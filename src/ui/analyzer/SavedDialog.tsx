import { useRef, useState } from 'react';
import { fromJson, results, toJson, type Scenario } from '../../analysis/storage';
import { formatPercent } from '../../session/format';
import { Dialog } from '../Dialog';

function download(name: string, json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const fileName = (title: string): string =>
  `${
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'scenario'
  }.json`;

interface Props {
  scenarios: readonly Scenario[];
  onChange: (scenarios: Scenario[]) => void;
  onOpen: (s: Scenario) => void;
  onClose: () => void;
}

export function SavedDialog({ scenarios, onChange, onOpen, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const importFile = async (file: File) => {
    const parsed = fromJson(await file.text());
    if (!parsed.ok) {
      setMessage(parsed.error);
      return;
    }
    // Fresh ids, so importing never overwrites something already saved.
    const added = parsed.scenarios.map((s) => ({ ...s, id: crypto.randomUUID() }));
    onChange([...added, ...scenarios]);
    setMessage(`Imported ${added.length} ${added.length === 1 ? 'scenario' : 'scenarios'}.`);
  };

  return (
    <Dialog title="Saved scenarios" onClose={onClose} wide>
      <div className="space-y-4">
        {scenarios.length === 0 && <p>Nothing saved yet. Scenarios stay in this browser only.</p>}
        <ul className="space-y-3">
          {scenarios.map((s) => {
            const [first] = results(s);
            return (
              <li key={s.id} className="border-ink rounded-xl border-3 bg-white p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold">{s.title}</h3>
                  <span className="text-sm font-semibold">
                    {s.kind === 'hypothetical' && 'Hypothetical. '}
                    {s.date}
                  </span>
                </div>
                {s.notes && <p className="text-sm whitespace-pre-wrap">{s.notes}</p>}
                {first && (
                  <p className="text-sm">
                    {first.player}: {first.fraction} = {formatPercent(first.probability)} (
                    {first.certainty})
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2 text-sm">
                  <button className="btn bg-mustard px-3 py-1" onClick={() => onOpen(s)}>
                    Open
                  </button>
                  <button
                    className="btn px-3 py-1"
                    onClick={() =>
                      onChange([
                        { ...s, id: crypto.randomUUID(), title: `${s.title} (copy)`.slice(0, 80) },
                        ...scenarios,
                      ])
                    }
                  >
                    Duplicate
                  </button>
                  <button
                    className="btn px-3 py-1"
                    onClick={() => download(fileName(s.title), toJson([s]))}
                  >
                    Export
                  </button>
                  <button
                    className={`btn px-3 py-1 ${deleting === s.id ? 'bg-tomato text-white' : ''}`}
                    onBlur={() => setDeleting(null)}
                    onClick={() =>
                      deleting === s.id
                        ? onChange(scenarios.filter((x) => x.id !== s.id))
                        : setDeleting(s.id)
                    }
                  >
                    {deleting === s.id ? 'Delete for good?' : 'Delete'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          {scenarios.length > 1 && (
            <button
              className="btn"
              onClick={() => download('flip7-scenarios.json', toJson(scenarios))}
            >
              Export all
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Scenario file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void importFile(file);
            }}
          />
        </div>
        {message && (
          <p role="status" className="font-semibold">
            {message}
          </p>
        )}
      </div>
    </Dialog>
  );
}

export function SaveDialog({
  scenario,
  onSave,
  onClose,
}: {
  scenario: Scenario;
  onSave: (s: Scenario) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(scenario);
  const field = 'border-ink mt-1 block w-full rounded-lg border-2 bg-white px-2 py-1.5 font-medium';
  return (
    <Dialog title="Save scenario" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...draft, title: draft.title.trim() || 'Untitled' });
        }}
      >
        <label className="block font-bold">
          Title
          <input
            className={field}
            maxLength={80}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label className="block font-bold">
          Date (optional)
          <input
            type="date"
            className={field}
            value={draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          />
        </label>
        <label className="block font-bold">
          Notes (optional)
          <textarea
            rows={3}
            maxLength={2000}
            className={field}
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </label>
        <button className="btn bg-tomato w-full py-3 text-lg text-white">
          Save in this browser
        </button>
      </form>
    </Dialog>
  );
}
