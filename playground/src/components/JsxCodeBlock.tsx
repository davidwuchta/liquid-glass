"use client";

import React from "react";

const TOKEN_REGEX =
  /(<\/|\/>|[<>]|"(?:[^"\\]|\\.)*"|\b(?:true|false)\b|\b\d+(?:\.\d+)?\b|\b[A-Z]\w*\b|\b[a-zA-Z_]\w*(?=\s*[=:])|[{}[\]=,:])/g;

function getTokenClass(token: string): string {
  if (token.startsWith('"')) {
    return "text-[#98C379]";
  }
  if (/^[A-Z]/.test(token)) {
    return "text-[#E5C07B]";
  }
  if (
    token === "true" ||
    token === "false" ||
    /^\d/.test(token) ||
    /^[a-z_]/.test(token)
  ) {
    return "text-[#D19A66]";
  }
  if (token === "{" || token === "}") {
    return "text-[#61AFEF]";
  }
  return "text-[#ABB2BF]";
}

export function JsxCodeBlock({ code }: { code: string }) {
  const parts = code.split(TOKEN_REGEX);

  return (
    <pre className="overflow-x-auto rounded-3xl border border-border bg-cell p-4 font-mono text-xs leading-relaxed text-[#ABB2BF]">
      <code>
        {parts.map((part, i) =>
          i % 2 === 1 ? (
            <span key={i} className={getTokenClass(part)}>
              {part}
            </span>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          ),
        )}
      </code>
    </pre>
  );
}
