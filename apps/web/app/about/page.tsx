import { redirect } from "next/navigation";

/** The front page lived here for a day while the home address was the contents (plan 017). Old links land on it. */
export default function AboutPage() {
  redirect("/");
}
