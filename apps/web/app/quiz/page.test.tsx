/**
 * Behaviors (plan 021): the quiz page, at /quiz.
 * - one h1, "Quizzes", and a sentence that says what a quiz is
 * - the published chapters in order; stubs are not listed
 * - a chapter that is read links straight to its quiz (/lesson/<id>?quiz=1)
 * - the chapter being read links to its story: read it first
 * - a chapter not open yet is plain words, with no link
 * - while the contents load there is a skeleton; if they fail, a plain message and a link to the contents
 * - a list already on screen stays, with no error over it, when a later reload fails
 * - with no written chapter yet, a sentence says so in place of an empty list
 * - the header's menu marks Quiz as current, and the menu at the foot is there
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import type { Tree } from "@/lib/types.generated";
import QuizPage from "./page";

const api = vi.hoisted(() => ({ getTree: vi.fn(), getLesson: vi.fn() }));
vi.mock("@/lib/api", () => ({ getApiClient: () => api }));
vi.mock("next/navigation", () => ({ usePathname: () => "/quiz" }));

/** Three written chapters, one in each state, and a stub. */
function threeStates(): Tree {
  const tree = structuredClone(MOCK_TREE);
  const [first, second, third] = tree.units[0].lessons;
  Object.assign(first, { status: "done", title: "One: the dinner", title_tl: "Una: ang hapunan" });
  Object.assign(second, { status: "active", published: true, title: "Two: Ibarra", title_tl: null });
  Object.assign(third, { status: "locked", published: true, title: "Three: the table", title_tl: null });
  tree.units[0].lessons = [first, second, third, { ...third, id: "stub-id", slug: "stub", title: "Four: a stub", published: false }];
  return tree;
}

function open(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <QuizPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  api.getTree.mockReset().mockResolvedValue(threeStates());
});

describe("the quiz page", () => {
  it("has one h1 and says what a quiz is", () => {
    open();
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent("Quizzes");
    expect(screen.getByText("Each chapter has a short quiz. Read a chapter, then test what you remember.")).toBeInTheDocument();
  });

  it("lists the written chapters in order, each with what its state allows", async () => {
    open();
    const rows = await screen.findAllByRole("listitem");
    expect(rows.map((r) => within(r).getByRole("heading", { level: 2 }).textContent)).toEqual(["One: the dinner", "Two: Ibarra", "Three: the table"]);
    const [done, active, locked] = rows;
    const tree = threeStates();

    // Read: straight to the quiz.
    expect(within(done).getByRole("link", { name: /Take the quiz/ })).toHaveAttribute("href", `/lesson/${tree.units[0].lessons[0].id}?quiz=1`);
    // Being read: the story first.
    const read = within(active).getByRole("link", { name: /Read this chapter first/ });
    expect(read).toHaveAttribute("href", `/lesson/${tree.units[0].lessons[1].id}`);
    expect(within(active).queryByRole("link", { name: /Take the quiz/ })).toBeNull();
    // Not open yet: words only.
    expect(within(locked).getByText("Opens after the chapters before it")).toBeInTheDocument();
    expect(within(locked).queryByRole("link")).toBeNull();
    // The stub is not there at all.
    expect(screen.queryByText("Four: a stub")).toBeNull();
  });

  it("names each link by its chapter, so two links never read the same", async () => {
    const tree = threeStates();
    tree.units[0].lessons[1].status = "done";
    api.getTree.mockResolvedValue(tree);
    open();
    const takes = await screen.findAllByRole("link", { name: /Take the quiz/ });
    expect(takes).toHaveLength(2);
    expect(new Set(takes.map((l) => l.getAttribute("aria-label") ?? l.getAttribute("aria-labelledby") ?? l.textContent)).size).toBe(2);
  });

  it("shows a skeleton while the contents load", () => {
    api.getTree.mockReturnValue(new Promise(() => {}));
    open();
    expect(screen.getByLabelText("Loading contents")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  it("says so plainly when the contents fail, with a link to the contents", async () => {
    api.getTree.mockRejectedValue(new Error("offline"));
    open();
    expect(await screen.findByText("Could not load the contents. Check your connection and try again.")).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByRole("link", { name: "See all the chapters" })).toHaveAttribute("href", "/chapters");
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  it("keeps the list, with no error beside it, when a reload in the background fails", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["tree"], threeStates());
    api.getTree.mockRejectedValue(new Error("offline"));
    open(client);
    await vi.waitFor(() => expect(client.getQueryState(["tree"])?.status).toBe("error"));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Could not load the contents. Check your connection and try again.")).toBeNull();
  });

  it("says that no quiz is there yet when no chapter is written, in place of an empty list", async () => {
    const tree = threeStates();
    for (const lesson of tree.units[0].lessons) lesson.published = false;
    api.getTree.mockResolvedValue(tree);
    open();
    expect(await screen.findByText("No quizzes yet. More chapters are being written.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the same in Tagalog", async () => {
    setLang("tl");
    api.getTree.mockResolvedValue({ units: [] });
    open();
    expect(await screen.findByText("Wala pang pagsusulit. Isinusulat pa ang iba pang kabanata.")).toBeInTheDocument();
  });

  it("has the header's menu with Quiz current, and the menu at its foot", () => {
    open();
    const menu = screen.getByRole("navigation", { name: "Pages of the site" });
    expect(within(menu).getByRole("link", { name: "Quiz" })).toHaveAttribute("aria-current", "page");
    expect(within(screen.getByRole("navigation", { name: "Site menu" })).getAllByRole("link")).toHaveLength(6);
  });

  it("reads in Tagalog, with the chapter's Tagalog title", async () => {
    setLang("tl");
    open();
    expect(screen.getByRole("heading", { level: 1, name: "Mga pagsusulit" })).toBeInTheDocument();
    const [done, active, locked] = await screen.findAllByRole("listitem");
    expect(within(done).getByRole("heading", { level: 2 })).toHaveTextContent("Una: ang hapunan");
    expect(within(done).getByRole("link", { name: /Sagutan ang pagsusulit/ })).toBeInTheDocument();
    expect(within(active).getByRole("link", { name: /Basahin muna ang kabanatang ito/ })).toBeInTheDocument();
    expect(within(locked).getByText("Mabubuksan pagkatapos ng mga naunang kabanata")).toBeInTheDocument();
  });
});
