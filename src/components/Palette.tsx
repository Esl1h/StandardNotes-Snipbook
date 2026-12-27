import { useEffect, useRef, useState } from 'react';

export interface Command {
  name: string;
  run: () => void;
}

/** A filterable list of commands. Enter runs the highlighted one, Escape closes. */
export default function Palette({
  commands,
  onClose,
}: {
  commands: Command[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const words = query.toLowerCase().split(/\s+/);
  const found = commands.filter(({ name }) =>
    words.every((word) => name.toLowerCase().includes(word))
  );

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    document.getElementById(`command-${index}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [index]);

  const pick = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    command.run();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
    else if (event.key === 'Enter') pick(found[index]);
    else if (event.key === 'ArrowDown') setIndex(Math.min(index + 1, found.length - 1));
    else if (event.key === 'ArrowUp') setIndex(Math.max(index - 1, 0));
    else return;
    event.preventDefault();
  };

  return (
    <div
      className="backdrop"
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="dialog" role="dialog" aria-label="Commands">
        <input
          ref={input}
          role="combobox"
          aria-label="Search commands"
          aria-expanded="true"
          aria-controls="commands"
          aria-activedescendant={found[index] ? `command-${index}` : undefined}
          placeholder="Type a command..."
          value={query}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
        />
        <ul id="commands" role="listbox">
          {found.map((command, position) => (
            <li
              key={command.name}
              id={`command-${position}`}
              role="option"
              aria-selected={position === index}
              onClick={() => pick(command)}
            >
              {command.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
