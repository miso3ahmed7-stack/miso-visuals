import { Fragment } from "react";

/** Splits copy into words; *asterisks* mark emphasis. Each word can be lit on its own by scroll. */
export default function Rich({ text }: { text: string }) {
  return text.split(/(\*[^*]+\*)/).filter(Boolean).map((part, i) => {
    const em = part.length > 2 && part.startsWith("*") && part.endsWith("*");
    const words = (em ? part.slice(1, -1) : part).split(/(\s+)/).filter(Boolean);
    return (
      <Fragment key={i}>
        {words.map((w, j) => (/^\s+$/.test(w) ? " " : <span key={j} data-w="" className={em ? "w em" : "w"}>{w}</span>))}
      </Fragment>
    );
  });
}
