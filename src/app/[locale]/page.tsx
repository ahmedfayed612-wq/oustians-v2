export const generateStaticParams = () => [
  { locale: "en" },
  { locale: "ar" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <h1 className="text-3xl font-bold">Oustians</h1>
      <p className="mt-4 text-muted-foreground">Obour University Community</p>
    </div>
  );
}
