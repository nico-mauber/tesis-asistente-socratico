import type { Topic } from "../api/client";

interface Props {
  topics: Topic[];
  selected: Topic | null;
  onSelect: (topic: Topic) => void;
}

export function TopicSelector({ topics, selected, onSelect }: Props) {
  return (
    <div className="px-4 sm:px-5 py-4 border-b border-white/10 glass shrink-0">
      <p className="text-[11px] text-gray-500 uppercase tracking-[0.15em] font-semibold mb-3">
        Seleccioná el tema
      </p>
      <div className="flex flex-wrap gap-2">
        {topics.map((topic) => {
          const active = selected?.id === topic.id;
          return (
            <button
              key={topic.id}
              onClick={() => onSelect(topic)}
              className={`group flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-xl text-sm font-medium transition-all duration-150 active:scale-95 ${
                active
                  ? "bg-brand-gradient text-white shadow-glow-sm"
                  : "bg-ink-800 text-gray-300 border border-white/5 hover:border-brand-500/40 hover:text-white hover:bg-ink-700"
              }`}
            >
              <span
                className={`grid place-items-center h-5 w-5 rounded-lg text-[11px] font-bold ${
                  active ? "bg-white/20 text-white" : "bg-ink-700 text-brand-300 group-hover:bg-ink-600"
                }`}
              >
                {topic.topic_order}
              </span>
              {topic.name}
            </button>
          );
        })}
      </div>
      {selected && (
        <p className="mt-3 text-xs text-gray-500 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]" />
          El tutor usa material de los temas <strong className="text-gray-300">1 a {selected.topic_order}</strong>.
        </p>
      )}
    </div>
  );
}
