'use client';

export default function CategoryStrip({
  categories = ['All'],
  activeCategory,
  onSelectCategory,
}) {
  const list = categories[0] === 'All' ? categories : ['All', ...categories];

  return (
    <nav
      aria-label="Product categories"
      className="bg-white border-b border-[#E0E0E0] sticky top-[106px] md:top-14 z-20"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-3 py-2.5">
          {list.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--brand-primary, #880E4F)',
                        borderColor: 'var(--brand-primary, #880E4F)',
                      }
                    : undefined
                }
                className={`shrink-0 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors border min-h-[36px] ${
                  isActive
                    ? 'text-white'
                    : 'bg-[#F1F3F6] text-[#212121] border-[#E0E0E0] hover:bg-gray-200'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
