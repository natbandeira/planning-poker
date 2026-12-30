import { RoomApp } from "@/components/RoomApp";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RoomApp id={id} />;
}
