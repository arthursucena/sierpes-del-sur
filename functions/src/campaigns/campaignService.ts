import {FieldValue, Firestore} from "firebase-admin/firestore";
import {
  CampaignActor,
  CampaignAccess,
  canReadCampaign,
  canManageCampaign,
  canReadCampaignSecrets,
  campaignText,
  campaignId,
  campaignLocalDateTime,
} from "./policy";

export interface Campaign extends CampaignAccess {
  id: string;
  title: string;
  system: string;
  premise: string;
  tone: string;
  agreements: string;
  status: "active" | "archived";
}
const metadata = (data: Record<string, unknown>) => ({
  title: campaignText(data.title, 100, true),
  system: campaignText(data.system, 100, true),
  premise: campaignText(data.premise, 2000),
  tone: campaignText(data.tone, 500),
  agreements: campaignText(data.agreements, 2000),
});
/**
 * Normalize the roster, including the director.
 * @param {unknown} value Candidate member identifiers.
 * @param {string} master Assigned director identifier.
 * @return {string[]} Unique bounded roster.
 */
function roster(value: unknown, master: string): string[] {
  if (!Array.isArray(value) || value.length > 30) {
    throw new Error("INVALID_CAMPAIGN_DATA");
  }
  const result = [...new Set([master, ...value.map(campaignId)])];
  if (result.length > 30) throw new Error("INVALID_CAMPAIGN_DATA");
  return result;
}
/**
 * Project only public campaign fields from a stored record.
 * @param {string} id Campaign identifier.
 * @param {Object} data Stored data.
 * @return {Campaign} Campaign metadata without private notes.
 */
function projectCampaign(id: string, data: Record<string, unknown>): Campaign {
  return {
    id,
    ...metadata(data),
    masterMemberId: campaignId(data.masterMemberId),
    participantIds: roster(
      data.participantIds,
      campaignId(data.masterMemberId),
    ),
    status: data.status === "archived" ? "archived" : "active",
  };
}

/**
 * Server-authorize campaign reads and mutations.
 * @param {Firestore} db Database connection.
 * @param {string} uid Authenticated account identifier.
 * @param {string} command Requested operation.
 * @param {Object} data Operation payload.
 * @return {Promise<unknown>} Authorized projection or mutation result.
 */
export async function campaignService(
  db: Firestore,
  uid: string,
  command: string,
  data: Record<string, unknown>,
): Promise<unknown> {
  const account = await db.collection("accounts").doc(uid).get();
  const role = account.get("role");
  if (!account.exists || (role !== "admin" && role !== "member")) {
    throw new Error("CAMPAIGN_FORBIDDEN");
  }
  const memberId = account.get("memberId");
  if (typeof memberId === "string") {
    const member = await db
      .collection("members")
      .doc(campaignId(memberId))
      .get();
    if (!member.exists || member.get("status") !== "active") {
      throw new Error("CAMPAIGN_FORBIDDEN");
    }
  } else if (role !== "admin") throw new Error("CAMPAIGN_FORBIDDEN");
  const actor: CampaignActor = {
    uid,
    role,
    ...(typeof memberId === "string" ? {memberId} : {}),
  };
  if (command === "list") {
    const query =
      role === "admin" ?
        db.collection("campaigns").limit(200) :
        db
          .collection("campaigns")
          .where("participantIds", "array-contains", memberId)
          .limit(200);
    const docs = await query.get();
    return docs.docs.map((doc) => projectCampaign(doc.id, doc.data()));
  }
  if (command === "directory") {
    if (role !== "admin") {
      const managed = await db
        .collection("campaigns")
        .where("masterMemberId", "==", memberId)
        .limit(1)
        .get();
      if (managed.empty) throw new Error("CAMPAIGN_FORBIDDEN");
    }
    const members = await db
      .collection("members")
      .where("status", "==", "active")
      .select("displayName")
      .limit(500)
      .get();
    return members.docs.map((doc) => ({
      id: doc.id,
      displayName: doc.get("displayName"),
    }));
  }
  if (command === "create") {
    if (role !== "admin") throw new Error("CAMPAIGN_FORBIDDEN");
    const master = campaignId(data.masterMemberId);
    const participants = roster(data.participantIds, master);
    const campaign = {
      ...metadata(data),
      masterMemberId: master,
      participantIds: participants,
      status: "active",
    };
    const ref = db.collection("campaigns").doc();
    await db.runTransaction(async (tx) => {
      const latestAccount = await tx.get(account.ref);
      if (latestAccount.get("role") !== "admin") {
        throw new Error("CAMPAIGN_FORBIDDEN");
      }
      const members = await Promise.all(
        participants.map((id) => tx.get(db.collection("members").doc(id))),
      );
      const invalidMember = members.some(
        (doc) => !doc.exists || doc.get("status") !== "active",
      );
      if (invalidMember) {
        throw new Error("CAMPAIGN_INVALID_MEMBER");
      }
      tx.create(ref, {
        ...campaign,
        createdBy: uid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    return {id: ref.id};
  }
  const id = campaignId(data.campaignId);
  const ref = db.collection("campaigns").doc(id);
  if (command === "get") {
    const doc = await ref.get();
    if (!doc.exists) throw new Error("CAMPAIGN_NOT_FOUND");
    const campaign = projectCampaign(id, doc.data()!);
    if (!canReadCampaign(actor, campaign)) {
      throw new Error("CAMPAIGN_FORBIDDEN");
    }
    const [sessions, journal] = await Promise.all([
      ref.collection("sessions").orderBy("startsAt", "desc").limit(100).get(),
      ref.collection("journal").orderBy("date", "desc").limit(100).get(),
    ]);
    const secret = canReadCampaignSecrets(actor, campaign) ?
      await ref.collection("private").doc("master").get() :
      null;
    const members = await Promise.all(
      campaign.participantIds.map((member) =>
        db.collection("members").doc(member).get(),
      ),
    );
    return {
      campaign,
      canManage: canManageCampaign(actor, campaign),
      canReadSecrets: canReadCampaignSecrets(actor, campaign),
      roster: members.map((doc) => ({
        id: doc.id,
        displayName: doc.get("displayName") || "Socio",
      })),
      sessions: sessions.docs.map((doc) => ({
        id: doc.id,
        startsAt: doc.get("startsAt"),
        location: doc.get("location"),
        status: doc.get("status"),
        responses: doc.get("responses") || {},
      })),
      journal: journal.docs.map((doc) => ({
        id: doc.id,
        date: doc.get("date"),
        title: doc.get("title"),
        summary: doc.get("summary"),
      })),
      ...(secret ? {privateNotes: secret.get("notes") || ""} : {}),
    };
  }
  return db.runTransaction(async (tx) => {
    const [doc, latestAccount] = await Promise.all([
      tx.get(ref),
      tx.get(account.ref),
    ]);
    if (!doc.exists) throw new Error("CAMPAIGN_NOT_FOUND");
    if (
      latestAccount.get("role") !== role ||
      latestAccount.get("memberId") !== memberId
    ) {
      throw new Error("CAMPAIGN_FORBIDDEN");
    }
    if (actor.memberId) {
      const currentMember = await tx.get(
        db.collection("members").doc(actor.memberId),
      );
      if (!currentMember.exists || currentMember.get("status") !== "active") {
        throw new Error("CAMPAIGN_FORBIDDEN");
      }
    }
    const campaign = projectCampaign(id, doc.data()!);
    if (!canReadCampaign(actor, campaign)) {
      throw new Error("CAMPAIGN_FORBIDDEN");
    }
    if (command === "rsvp") {
      if (
        !actor.memberId ||
        !campaign.participantIds.includes(actor.memberId) ||
        campaign.status === "archived"
      ) {
        throw new Error("CAMPAIGN_FORBIDDEN");
      }
      if (!["yes", "no", "maybe"].includes(String(data.response))) {
        throw new Error("INVALID_CAMPAIGN_DATA");
      }
      const sessionRef = ref
        .collection("sessions")
        .doc(campaignId(data.sessionId));
      const session = await tx.get(sessionRef);
      if (!session.exists || session.get("status") !== "scheduled") {
        throw new Error("CAMPAIGN_SESSION_UNAVAILABLE");
      }
      tx.update(sessionRef, {
        responses: {
          ...(session.get("responses") || {}),
          [actor.memberId]: data.response,
        },
      });
      return {saved: true};
    }
    if (!canManageCampaign(actor, campaign)) {
      throw new Error("CAMPAIGN_FORBIDDEN");
    }
    if (command === "update") {
      const master =
        role === "admin" ?
          campaignId(data.masterMemberId) :
          campaign.masterMemberId;
      const participants = roster(data.participantIds, master);
      const members = await Promise.all(
        participants.map((member) =>
          tx.get(db.collection("members").doc(member)),
        ),
      );
      if (
        members.some(
          (member) => !member.exists || member.get("status") !== "active",
        )
      ) {
        throw new Error("CAMPAIGN_INVALID_MEMBER");
      }
      tx.update(ref, {
        ...metadata(data),
        masterMemberId: master,
        participantIds: participants,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (command === "archive") {
      if (data.status !== "active" && data.status !== "archived") {
        throw new Error("INVALID_CAMPAIGN_DATA");
      }
      tx.update(ref, {
        status: data.status,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (campaign.status === "archived") {
      throw new Error("CAMPAIGN_ARCHIVED");
    } else if (command === "session") {
      const startsAt = campaignLocalDateTime(data.startsAt);
      const location = campaignText(data.location, 200, true);
      tx.create(ref.collection("sessions").doc(), {
        startsAt,
        location,
        status: "scheduled",
        responses: {},
        createdBy: uid,
      });
    } else if (command === "cancelSession") {
      const sessionRef = ref
        .collection("sessions")
        .doc(campaignId(data.sessionId));
      const session = await tx.get(sessionRef);
      if (!session.exists) throw new Error("CAMPAIGN_SESSION_UNAVAILABLE");
      tx.update(sessionRef, {status: "cancelled"});
    } else if (command === "journal") {
      const date = campaignLocalDateTime(
        `${campaignText(data.date, 10, true)}T12:00`,
      ).slice(0, 10);
      const title = campaignText(data.title, 100, true);
      const summary = campaignText(data.summary, 10000, true);
      tx.create(ref.collection("journal").doc(), {
        date,
        title,
        summary,
        createdBy: uid,
      });
    } else if (command === "privateNotes") {
      if (!canReadCampaignSecrets(actor, campaign)) {
        throw new Error("CAMPAIGN_FORBIDDEN");
      }
      tx.set(ref.collection("private").doc("master"), {
        notes: campaignText(data.notes, 20000),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else throw new Error("INVALID_CAMPAIGN_DATA");
    return {saved: true};
  });
}
