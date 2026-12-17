// Structured logs carry only requestId, operation, timing, revision, outcome.
// Never tokens, bodies, names or budgets.
export type LogEntry = {
  requestId: string;
  operation: string;
  outcome: string;
  durationMs: number;
  revision?: number;
};

export type LogSink = (entry: LogEntry) => void;

export const consoleLogSink: LogSink = (entry) => {
  console.log(JSON.stringify(entry));
};
