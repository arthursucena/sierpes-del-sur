export type TableReservationStatus = 'pending' | 'confirmed' | 'waitlisted' | 'cancelled';

export type TableReservationRequester =
  | {
      type: 'member';
      memberId: string;
    }
  | {
      type: 'guest';
      guestName: string;
      guestContact: string;
    };

export interface TableReservation {
  id: string;
  weeklyTableId: string;
  requester: TableReservationRequester;
  status: TableReservationStatus;
  createdAt: string;
}

export type CreateTableReservationInput = Omit<TableReservation, 'id' | 'status' | 'createdAt'>;
