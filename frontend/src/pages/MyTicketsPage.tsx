import React from 'react';
import { TicketsPage } from './TicketsPage';

export const MyTicketsPage: React.FC = () => {
  return <TicketsPage filterMyTickets={true} />;
};
