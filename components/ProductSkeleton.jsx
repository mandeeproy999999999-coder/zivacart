export default function ProductSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="bg-white border border-[#E0E0E0] rounded-md overflow-hidden animate-pulse"
        >
          <div className="w-full aspect-square bg-gray-200" />
          <div className="p-2.5 space-y-2">
            <div className="h-3 w-1/3 bg-gray-200 rounded" />
            <div className="h-3.5 w-full bg-gray-200 rounded" />
            <div className="h-3.5 w-2/3 bg-gray-200 rounded" />
            <div className="h-5 w-1/2 bg-gray-200 rounded mt-1" />
            <div className="h-11 w-full bg-gray-200 rounded mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}
