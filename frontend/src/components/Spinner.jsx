export default function Spinner() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex justify-center items-center h-64"
    >
      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      <span className="sr-only">Loading...</span>
    </div>
  );
}
