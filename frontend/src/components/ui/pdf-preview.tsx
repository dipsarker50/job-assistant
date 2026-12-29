export function PdfPreview({ title, src }: { title: string; src: string }) {
  return (
    <>
      <iframe
        key={src}
        title={title}
        src={`${src}#navpanes=0&view=FitH`}
        className="h-[80vh] w-full rounded-md border border-line bg-surface"
      />
      {/* Many phones cannot show a PDF inside a page. */}
      <a href={src} target="_blank" className="mt-2 inline-block text-sm text-brand underline">
        Open PDF
      </a>
    </>
  );
}
