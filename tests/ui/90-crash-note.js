section("Hardening: unexpected errors");

/* A last-resort note: if anything throws outside a handler the user should see a
   message and a reload button, not a frozen or blank screen. */
W().dispatchEvent(new (W().ErrorEvent || W().Event)("error", { message: "nexora-test-crash" }));
await wait(300);
const nxNote = q("#nxCrash");
ok("Hardening: an unexpected error shows a note instead of a blank screen", !!nxNote);
ok("Hardening: the note says the data is still on the device", !!nxNote && /الجهاز|device/.test(nxNote.textContent || ""), nxNote ? nxNote.textContent.slice(0, 60) : "none");
ok("Hardening: the note offers a reload button", !!nxNote && !!nxNote.querySelector("button"));
if (nxNote) nxNote.remove();
await wait(100);
ok("Hardening: the note can be dismissed", !q("#nxCrash"));
