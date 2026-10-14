import {initializeApp, deleteApp} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {campaignService} from "../../src/campaigns/campaignService";

const app = initializeApp(
  {projectId: `demo-campaign-${Date.now()}`},
  `campaign-${Date.now()}`,
);
const db = getFirestore(app);
const meta = {
  title: "Prueba aislada",
  system: "Sistema de prueba",
  premise: "Propuesta",
  tone: "Aventura",
  agreements: "Acordados",
  masterMemberId: "master",
  participantIds: ["player"],
};
let id = "";
const run = (
  uid: string,
  command: string,
  data: Record<string, unknown> = {},
) => campaignService(db, uid, command, {campaignId: id, ...data});
beforeAll(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("These tests require an isolated emulator project.");
  }
  for (const member of ["master", "player", "outsider"]) {
    await db
      .collection("members")
      .doc(member)
      .set({displayName: member, status: "active"});
    await db
      .collection("accounts")
      .doc(member)
      .set({role: "member", memberId: member});
  }
  await db.collection("accounts").doc("admin").set({role: "admin"});
  id = ((await run("admin", "create", meta)) as {id: string}).id;
}, 30000);
afterAll(async () => {
  await db.recursiveDelete(db.collection("campaigns"));
  await db.recursiveDelete(db.collection("members"));
  await db.recursiveDelete(db.collection("accounts"));
  await deleteApp(app);
});
describe("campaign server permissions", () => {
  it("denies creation and editing to players", async () => {
    await expect(run("player", "create", meta)).rejects.toThrow(
      "CAMPAIGN_FORBIDDEN",
    );
    await expect(run("player", "update", meta)).rejects.toThrow(
      "CAMPAIGN_FORBIDDEN",
    );
  });
  it("does not leak director notes to players or admins", async () => {
    await run("master", "privateNotes", {notes: "SECRET_MARKER_123"});
    for (const actor of ["admin", "player"]) {
      const result = await run(actor, "get");
      expect(JSON.stringify(result)).not.toContain("SECRET_MARKER_123");
      expect(result).not.toHaveProperty("privateNotes");
      await expect(
        run(actor, "privateNotes", {notes: "overwrite"}),
      ).rejects.toThrow("CAMPAIGN_FORBIDDEN");
    }
    expect(await run("master", "get")).toHaveProperty(
      "privateNotes",
      "SECRET_MARKER_123",
    );
  });
  it("denies campaign reads and rsvps to outsiders", async () => {
    await expect(run("outsider", "get")).rejects.toThrow("CAMPAIGN_FORBIDDEN");
    await expect(
      run("outsider", "rsvp", {sessionId: "x", response: "yes"}),
    ).rejects.toThrow("CAMPAIGN_FORBIDDEN");
  });
  it("records only own RSVP and blocks cancelled sessions", async () => {
    await run("master", "session", {
      startsAt: "2026-10-30T20:00",
      location: "Prueba",
    });
    const detail = (await run("master", "get")) as {sessions: {id: string}[]};
    const sessionId = detail.sessions[0].id;
    await run("player", "rsvp", {
      sessionId,
      response: "yes",
      memberId: "outsider",
    });
    const session = await db
      .collection("campaigns")
      .doc(id)
      .collection("sessions")
      .doc(sessionId)
      .get();
    expect(session.get("responses")).toEqual({player: "yes"});
    await run("master", "cancelSession", {sessionId});
    await expect(
      run("player", "rsvp", {sessionId, response: "yes"}),
    ).rejects.toThrow("CAMPAIGN_SESSION_UNAVAILABLE");
  });
  it("does not let a director reassign their own campaign", async () => {
    await run("master", "update", {...meta, masterMemberId: "outsider"});
    expect(await run("master", "get")).toHaveProperty(
      "campaign.masterMemberId",
      "master",
    );
  });
  it("revokes access for inactive members", async () => {
    await db.collection("members").doc("player").update({status: "inactive"});
    await expect(run("player", "get")).rejects.toThrow("CAMPAIGN_FORBIDDEN");
  });
});
