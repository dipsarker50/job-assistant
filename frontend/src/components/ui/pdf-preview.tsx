export function PdfPreview({ title, src }: { title: string; src: string }) {
  return (
    <>
      <iframe
        key={src}
        title={title}
        src={`${src}#toolbar=0&navpanes=0&view=FitH`}
        className="h-[80vh] w-full rounded-[0.625rem] bg-white ring-[1.5px] ring-line"
      />
      {/* Many phones cannot show a PDF inside a page. */}
      <a href={src} target="_blank" className="link mt-2 inline-flex min-h-11 items-center">
        Open PDF
      </a>
    </>
  );
}
