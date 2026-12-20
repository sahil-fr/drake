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
          Explore the tools and platforms we&apos;ve built to keep the community safe.
        </p>
      </div>

      <div className="max-w-md mx-auto">
        {OUR_PROJECTS.map((project) => (
          <button
            key={project.id}
            type="button"
            onClick={() => {
              triggerHaptic('light');
              openExternalUrl(project.url);
            }}
            aria-label={`Open ${project.handle}`}
            className="w-full text-left rounded-2xl border border-[#22252A] bg-[#0D0E11] p-6 sm:p-7 transition-colors hover:border-[#3A404B] hover:bg-[#121418] active:scale-[0.99] cursor-pointer"
          >
            <div className="flex items-center gap-4">
              {project.logoUrl ? (
                <img
                  src={project.logoUrl}
                  alt={`${project.handle} logo`}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-[#2B2F37] bg-black object-cover"
                />
              ) : (
                <div
                  className="h-14 w-14 shrink-0 rounded-2xl border border-[#2B2F37] bg-[#1A1C21] flex items-center justify-center font-display text-sm font-extrabold tracking-tight"
                  style={{ color: project.accentColor }}
                >
                  {project.badgeText}
                </div>
              )}

              <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white truncate">
                {project.handle}
              </h2>
            </div>

            <p className="mt-5 text-[15px] leading-relaxed text-[#A1A1AA] break-words">
              {project.description}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
