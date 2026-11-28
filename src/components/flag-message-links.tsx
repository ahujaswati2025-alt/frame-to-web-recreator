import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { type FlagView, type LedgerMessage } from "@/lib/ledger";
import { messagesForFlag } from "@/lib/message-details";

export function FlagMessageLinks({ flag, rows, onSelect }: { flag: FlagView; rows: LedgerMessage[]; onSelect: (message: LedgerMessage) => void }) {
  const messages = messagesForFlag(rows, flag);
  return <div className="mt-1 text-xs text-muted-foreground">
    Messages: {messages.length ? messages.map((message, index) => <Fragment key={message.id}>
      {index > 0 && ", "}
      <Button variant="link" className="h-auto whitespace-normal p-0 text-xs font-semibold underline underline-offset-2" onClick={(event) => { event.stopPropagation(); onSelect(message); }} onKeyDown={(event) => event.stopPropagation()}>{message.id}</Button>
    </Fragment>) : "–"}
  </div>;
}