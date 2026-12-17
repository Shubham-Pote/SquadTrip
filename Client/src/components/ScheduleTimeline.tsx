type ScheduleDay = { head: string; bullets: string[] };

function parseScheduleLine(line: string): ScheduleDay {
  const match = /^(Day\s+\d+\s*·\s*[^—–]+?)\s*(?:—|–|\s-\s)\s*(.*)$/.exec(line);
  if (!match) return { head: '', bullets: [line] };
  const bullets = match[2]
    .split(' · ')
    .map((item) => item.trim())
    .filter(Boolean);
  return { head: match[1].trim(), bullets: bullets.length > 0 ? bullets : [match[2].trim()] };
}

export function ScheduleTimeline({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <ol className={['schedule-timeline', className ?? ''].filter(Boolean).join(' ')}>
      {lines.map((line, index) => {
        const day = parseScheduleLine(line);
        return (
          <li key={`${index}-${line}`} className="schedule-day">
            <span className="schedule-dot" aria-hidden="true" />
            <div className="schedule-card">
              {day.head ? <p className="schedule-day-label">{day.head}</p> : null}
              <ul className="schedule-bullets">
                {day.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
