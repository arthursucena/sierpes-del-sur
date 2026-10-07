export type ReservationStatus =
  | "pending"
  | "waitlisted"
  | "confirmed"
  | "cancelled";

export type ReservationCommand =
  | "request"
  | "waitlist"
  | "confirm"
  | "cancel";

export interface ReservationTransition {
  changed: boolean;
  status: ReservationStatus;
}

type ExistingReservationStatus = ReservationStatus;
type TransitionHandler = (
  status: ExistingReservationStatus,
) => ReservationTransition;

const requestTransitions: Record<
  ExistingReservationStatus,
  ReservationTransition
> = {
  pending: {
    changed: false,
    status: "pending",
  },
  waitlisted: {
    changed: false,
    status: "waitlisted",
  },
  confirmed: {
    changed: false,
    status: "confirmed",
  },
  cancelled: {
    changed: true,
    status: "pending",
  },
};

const waitlistTransitions: Partial<
  Record<ExistingReservationStatus, ReservationTransition>
> = {
  pending: {
    changed: true,
    status: "waitlisted",
  },
  waitlisted: {
    changed: false,
    status: "waitlisted",
  },
};

const confirmTransitions: Partial<
  Record<ExistingReservationStatus, ReservationTransition>
> = {
  pending: {
    changed: true,
    status: "confirmed",
  },
  waitlisted: {
    changed: true,
    status: "confirmed",
  },
  confirmed: {
    changed: false,
    status: "confirmed",
  },
};

const cancelTransitions: Record<
  ExistingReservationStatus,
  ReservationTransition
> = {
  pending: {
    changed: true,
    status: "cancelled",
  },
  waitlisted: {
    changed: true,
    status: "cancelled",
  },
  confirmed: {
    changed: true,
    status: "cancelled",
  },
  cancelled: {
    changed: false,
    status: "cancelled",
  },
};

const transitionHandlers: Record<
  ReservationCommand,
  TransitionHandler
> = {
  request: (status) => requestTransitions[status],

  waitlist: (status) => {
    const transition = waitlistTransitions[status];

    if (!transition) {
      throw new Error("RESERVATION_NOT_WAITLISTABLE");
    }

    return transition;
  },

  confirm: (status) => {
    const transition = confirmTransitions[status];

    if (!transition) {
      throw new Error("RESERVATION_NOT_CONFIRMABLE");
    }

    return transition;
  },

  cancel: (status) => cancelTransitions[status],
};

export function transitionReservationStatus(
  currentStatus: ReservationStatus | null,
  command: ReservationCommand,
): ReservationTransition {
  if (currentStatus === null) {
    if (command !== "request") {
      throw new Error("RESERVATION_NOT_FOUND");
    }

    return {
      changed: true,
      status: "pending",
    };
  }

  return transitionHandlers[command](currentStatus);
}
