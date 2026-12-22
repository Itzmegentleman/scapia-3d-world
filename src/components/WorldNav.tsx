import { ViewId } from '../data/types';
import { TOP_TABS } from '../store/worldStore';

interface WorldNavProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
}

export function WorldNav({ activeView, onSelectView }: WorldNavProps) {
  return (
    <nav
      aria-label="Scapia 3D World sections"
      className="relative z-30 h-10 w-full shrink-0 border-b border-[#FFFFFF]/12 bg-[#121110] text-[#B9B4AE]"
    >
      <div className="no-scrollbar flex h-full w-full items-center gap-0.5 overflow-x-auto px-3 sm:gap-1 sm:px-5">
        {TOP_TABS.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectView(tab.id)}
              data-testid={`tab-${tab.id}`}
              aria-current={active ? 'page' : undefined}
              className={`relative inline-flex h-full shrink-0 items-center px-2.5 text-[12px] whitespace-nowrap transition ${
                active ? 'font-semibold text-[#FFFFFF]' : 'font-medium text-[#B9B4AE] hover:text-[#FFFFFF]'
              }`}
            >
              <span>{tab.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 bottom-0 left-2 h-[2px] rounded-t-full bg-[#CE3E00]"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
