"use client";

import { Mascot } from "page-mascot";

export function PageMascotHost() {
  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 z-40">
      <Mascot
        directions="/mascots/kamran-directions.webp"
        reactions="/mascots/kamran-reactions.webp"
        label="Kamran IELTS mascot"
      />
    </div>
  );
}
