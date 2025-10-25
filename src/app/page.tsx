import ImageResizer from '@/components/image-resizer';

export default function Home() {
  return (
    <div className="w-full flex flex-col items-center">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
          The Ultimate Image Resizer
        </h1>
        <p className="max-w-2xl mx-auto text-lg text-muted-foreground">
          Resize, optimize, and enhance your images in seconds. Free, fast, and entirely in your browser.
        </p>
      </div>
      <ImageResizer />
    </div>
  );
}
