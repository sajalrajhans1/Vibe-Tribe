"use client";
import { useEffect, useState } from "react";

/** A timestamp in the viewer's locale and time zone, rendered after hydration so server and client never disagree. */
export default function Time({ iso, prefix = "" }: { iso: string | null | undefined; prefix?: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");
  }, [iso]);
  return text ? <>{prefix}{text}</> : null;
}
