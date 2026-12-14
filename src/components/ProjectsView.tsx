import { ExternalLink } from 'lucide-react';
import { OUR_PROJECTS } from '../data/seed';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';

export function ProjectsView() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <h1
          className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
          style={{ textWrap: 'balance' }}
        >
          Our Projects
        </h1>
        <p className="text-base text-[#A1A1AA] leading-relaxed">
          Explore the tools and platforms we've built to keep the community safe.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
        {OUR_PROJECTS.map((project) => (
          <article
            key={project.id}
            className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 flex flex-col justify-between transition-colors hover:border-[#30353E]"
          >
            <div>
              <div className="flex items-center gap-3.5">
                <div
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#2B2F37] bg-[#1A1C21] flex items-center justify-center font-display text-sm font-extrabold tracking-tight"
                  style={{ color: project.accentColor }}
                >
                  {project.badgeText}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-white truncate">
                    {project.handle}
                  </h2>
                  <p className="text-xs text-[#71717A]">{project.title}</p>
                </div>
              </div>

              <p className="mt-4 text-[15px] leading-relaxed text-[#A1A1AA]">
                {project.description}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-[#1C1F25]">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  openExternalUrl(project.url);
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-between rounded-xl border border-[#2B2F37] bg-[#16181D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-[#3F4550] hover:bg-[#1E2128] cursor-pointer"
              >
                <span>Open {project.handle}</span>
                <ExternalLink className="w-4 h-4 text-[#9CA3AF]" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
