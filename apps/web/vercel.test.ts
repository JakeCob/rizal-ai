/**
 * Behaviors (plan 014 A): the step Vercel runs before a build to decide
 * whether to build at all (ignoreCommand in vercel.json). Exit 0 skips the
 * build and exit 1 builds. Any other exit code fails the deployment, which
 * is how every push after a branch's first one failed: .vercelignore listed
 * .git, Vercel applies that file to Git deployments too, and git diff with
 * no repository prints its usage and exits 129.
 * - nothing changed under apps/web or packages/contracts since the last
 *   deployed commit: skip (0)
 * - something changed in either: build (1)
 * - the first push of a branch, with no previous commit: build (1)
 * - the previous commit is outside Vercel's 10-commit shallow clone: build (1)
 * - no git folder at all: build (1)
 * - .vercelignore does not list .git (the CLI skips it on upload by itself)
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "../..");
const { ignoreCommand } = JSON.parse(readFileSync(path.join(__dirname, "vercel.json"), "utf8")) as {
  ignoreCommand: string;
};

const FILES = ["apps/web/page.tsx", "packages/contracts/schema.json", "docs/notes.md"];
const UNKNOWN_SHA = "0123456789abcdef0123456789abcdef01234567";
const made: string[] = [];

/** Git cannot see a repository above the temporary folder, as on Vercel. */
function env(root: string, previousSha: string): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {
    ...process.env,
    VERCEL_GIT_PREVIOUS_SHA: previousSha,
    GIT_CEILING_DIRECTORIES: path.dirname(root),
  };
  delete clean.GIT_DIR;
  delete clean.GIT_WORK_TREE;
  return clean;
}

/** A folder shaped like this repo, without git. */
function tree(): string {
  const root = mkdtempSync(path.join(tmpdir(), "ignore-step-"));
  made.push(root);
  for (const file of FILES) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), "one\n");
  }
  return root;
}

function git(root: string, ...args: string[]): string {
  const identity = ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false"];
  const result = spawnSync("git", [...identity, ...args], { cwd: root, env: env(root, ""), encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  return result.stdout.trim();
}

/** The same tree with two commits; the second one changes a single file. */
function checkout(changed: string): { root: string; first: string } {
  const root = tree();
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "first");
  const first = git(root, "rev-parse", "HEAD");
  writeFileSync(path.join(root, changed), "two\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "second");
  return { root, first };
}

/** Vercel runs the command with sh from the project's root directory, apps/web. */
function exitCode(root: string, previousSha: string): number | null {
  return spawnSync("sh", ["-c", ignoreCommand], {
    cwd: path.join(root, "apps/web"),
    env: env(root, previousSha),
    encoding: "utf8",
  }).status;
}

afterAll(() => {
  for (const root of made) rmSync(root, { recursive: true, force: true });
});

describe("the Vercel ignored build step", () => {
  it("skips the build when only files outside the web app changed", () => {
    const { root, first } = checkout("docs/notes.md");
    expect(exitCode(root, first)).toBe(0);
  });

  it.each(["apps/web/page.tsx", "packages/contracts/schema.json"])("builds when %s changed", (changed) => {
    const { root, first } = checkout(changed);
    expect(exitCode(root, first)).toBe(1);
  });

  it("builds on the first push of a branch, when there is no previous commit", () => {
    const { root } = checkout("docs/notes.md");
    expect(exitCode(root, "")).toBe(1);
  });

  it("builds when the previous commit is not in the shallow clone", () => {
    const { root } = checkout("docs/notes.md");
    expect(exitCode(root, UNKNOWN_SHA)).toBe(1);
  });

  it("builds when there is no git folder", () => {
    expect(exitCode(tree(), UNKNOWN_SHA)).toBe(1);
  });

  it("is not undone by .vercelignore removing the git folder", () => {
    const ignored = readFileSync(path.join(repoRoot, ".vercelignore"), "utf8")
      .split("\n")
      .map((line) => line.trim().replace(/^\//, "").replace(/\/$/, ""));
    expect(ignored).not.toContain(".git");
  });
});
