"use client";
import { useRouter } from "next/navigation";
import { useMix, type PickInput } from "./mix-store";

export function LoadMix({ artists, children, className }: { artists: PickInput[]; children: React.ReactNode; className?: string }) {
  const { replaceAll } = useMix();
  const router = useRouter();
  return <button className={className} onClick={() => { replaceAll(artists); router.push("/mix"); }}>{children}</button>;
}
