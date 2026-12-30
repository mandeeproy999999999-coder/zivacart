'use client';

export default function CategoryStrip({
  categories = ['All'],
  categoryDiscountMap = {},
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
            const discount =
              category !== 'All'
                ? Number(categoryDiscountMap[category]) || 0
                : 0;

            return (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                style={
                  isActive
                    ? {
                        background:
                          'var(--brand-bg, var(--brand-primary, #880E4F))',
                        borderColor: 'var(--brand-primary, #880E4F)',
                      }
                    : undefined
                }
                className={`shrink-0 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors border min-h-[36px] inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-white'
                    : 'bg-[#F1F3F6] text-[#212121] border-[#E0E0E0] hover:bg-gray-200'
                }`}
              >
                <span>{category}</span>
                {discount > 0 && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-[#388E3C] text-white'
                    }`}
                  >
                    -{discount}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
