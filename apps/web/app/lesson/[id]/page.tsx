"use client";

import Link from "next/link";
import { useCallback, useEffect } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Runner } from "@/components/runner/Runner";
import { LanguagePicker } from "@/components/LanguagePicker";
import { printButton } from "@/components/ui/print-button";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { markVisited } from "@/lib/visit";

export default function LessonPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const api = getApiClient();
  const queryClient = useQueryClient();
  // Anyone who opens a lesson, by the start link or a shared address, is past the landing page (plan 017).
  useEffect(() => markVisited(), []);
  const lesson = useQuery({ queryKey: ["lesson", id], queryFn: () => api.getLesson(id) });
  const onCompleted = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["tree"] });
    void queryClient.invalidateQueries({ queryKey: ["review-due-count"] });
  }, [queryClient]);

  if (lesson.isError) {
    return (
      <div className="flex min-h-dvh flex-col items-center gap-4 p-6 text-center">
        <LanguagePicker className="self-end" />
        <p role="alert" className="mt-auto text-danger">
          {t.lessonFailed}
        </p>
        <Link href="/" className={printButton({ className: "mb-auto w-full md:w-80" })}>
          {t.backToContents}
        </Link>
      </div>
    );
  }
  if (!lesson.data) {
    return (
      <div className="flex flex-col gap-4 p-4 md:px-10" aria-busy="true" aria-label={t.lessonLoading}>
        <div className="h-4 w-full animate-pulse rounded-full bg-muted" />
        <div className="mt-6 h-6 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-6 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    );
  }
  return <Runner lesson={lesson.data} api={api} onCompleted={onCompleted} />;
}
