import { use } from "react";

type LoadingProps = { text: Promise<string> | null };

/** A part of the page that waits for its data, and hides everything beside it for so long. */
export const Loading = ({ text }: LoadingProps) => {
  if (text === null) {
    return null;
  }

  return <p>{use(text)}</p>;
};
