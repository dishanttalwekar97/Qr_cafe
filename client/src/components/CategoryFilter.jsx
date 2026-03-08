function CategoryFilter({ categories, activeCategory, onChange }) {
  return (
    <div className="hide-scrollbar flex gap-2 overflow-x-auto pb-2">
      {categories.map((category) => {
        const isActive = activeCategory === category;
        return (
          <button
            key={category}
            type="button"
            onClick={() => onChange(category)}
            className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
              isActive
                ? 'border-[#5a3214] bg-[#5a3214] text-[#fffaf5] shadow-md shadow-[#5a3214]/20'
                : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}

export default CategoryFilter;