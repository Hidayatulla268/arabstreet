import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Users, X } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../data/restaurant';
import { useStore } from '../context/StoreContext';
import type { ReservationRecord } from '../types/order';
import { ArabStreetCrest } from './Ornaments';

interface ReservationModalProps {
  open: boolean;
  initialSpaceId?: string;
  onClose: () => void;
}

const TIME_SLOTS = [
  '12:30 PM',
  '1:30 PM',
  '2:30 PM',
  '7:00 PM',
  '7:45 PM',
  '8:30 PM',
  '9:15 PM',
  '10:00 PM',
];

const OCCASIONS = ['Family Dinner', 'Birthday', 'Anniversary', 'Friends Mandi Feast', 'Corporate'];

export const ReservationModal: React.FC<ReservationModalProps> = ({
  open,
  initialSpaceId,
  onClose,
}) => {
  const { recordReservation, theme } = useStore();
  const spaces = theme.seatingSpaces?.length ? theme.seatingSpaces : RESTAURANT_CONFIG.seatingSpaces;
  const timeSlots = theme.reservationTimeSlots?.length ? theme.reservationTimeSlots : TIME_SLOTS;
  const occasions = theme.reservationOccasions?.length ? theme.reservationOccasions : OCCASIONS;
  const maxGuests = theme.maxGuests || 16;
  const today = new Date().toISOString().split('T')[0];
  const [spaceId, setSpaceId] = useState(initialSpaceId || spaces[0]?.id || 'private-majlis');
  const [date, setDate] = useState(today);
  const [timeSlot, setTimeSlot] = useState(timeSlots[0] || '8:30 PM');
  const [guests, setGuests] = useState(4);
  const [occasion, setOccasion] = useState(occasions[0] || 'Family Dinner');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [requests, setRequests] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<ReservationRecord | null>(null);

  useEffect(() => {
    if (initialSpaceId) setSpaceId(initialSpaceId);
  }, [initialSpaceId]);

  if (!open) return null;

  const selectedSpace =
    spaces.find((s) => s.id === spaceId) ??
    spaces[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 8) {
      setError('Please enter your name and mobile number to reserve.');
      return;
    }
    setError('');
    const refId = `MJ-${Math.floor(10000 + Math.random() * 89999)}`;
    const record: ReservationRecord = {
      refId,
      spaceName: selectedSpace.name,
      date,
      timeSlot,
      guests,
      occasion,
      name: name.trim(),
      phone: phone.trim(),
      requests: requests.trim(),
    };
    recordReservation({
      ...record,
      status: 'confirmed',
      createdAtIso: new Date().toISOString(),
    });
    setConfirmed(record);
  };

  const resetAndClose = () => {
    setConfirmed(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#02120E]/82 backdrop-blur-md"
        onClick={resetAndClose}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl liquid-glass animate-modal-pop bg-[#042A23]/80 border border-[#D4AF5A]/50 shadow-[0_30px_90px_rgba(0,0,0,0.75)] text-[#F8F2E4]">
        <button
          onClick={resetAndClose}
          className="absolute top-5 right-5 z-20 p-2 rounded-full border border-[#D4AF5A]/35 text-[#F0D58C] hover:bg-[#D4AF5A]/15 cursor-pointer"
          aria-label="Close reservation modal"
        >
          <X className="w-4 h-4" />
        </button>

        {confirmed ? (
          <div className="p-8 sm:p-10 text-center space-y-6">
            <ArabStreetCrest className="w-12 h-12 mx-auto" />
            <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#1E824C]/25 border border-[#1E824C] text-[#9BE7B8] text-[11px] font-semibold uppercase tracking-widest">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Reservation Confirmed
            </div>
            <h3 className="font-display text-2xl sm:text-3xl text-[#F0D58C] uppercase tracking-wide">
              {theme.content.reservationDoneTitle}
            </h3>

            <div className="rounded-2xl p-6 bg-[#F8F2E4] text-[#06352C] max-w-md mx-auto text-left space-y-3 border-2 border-[#C89F45]">
              <div className="flex items-center justify-between border-b border-[#DFD2B5] pb-2">
                <span className="font-display text-xs uppercase tracking-widest font-semibold">
                  Golden Guest Pass
                </span>
                <span className="font-mono font-bold text-sm text-[#8F6818]">
                  {confirmed.refId}
                </span>
              </div>
              <div className="font-display text-xl">{confirmed.spaceName}</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[#7A6B52] block">Date</span>
                  <span className="font-semibold">{confirmed.date}</span>
                </div>
                <div>
                  <span className="text-[#7A6B52] block">Time</span>
                  <span className="font-semibold">{confirmed.timeSlot}</span>
                </div>
                <div>
                  <span className="text-[#7A6B52] block">Guests</span>
                  <span className="font-semibold">{confirmed.guests} Guests</span>
                </div>
                <div>
                  <span className="text-[#7A6B52] block">Occasion</span>
                  <span className="font-semibold">{confirmed.occasion}</span>
                </div>
              </div>
              <div className="text-xs text-[#564B3A] pt-2 border-t border-[#DFD2B5]">
                Reserved for <span className="font-semibold text-[#06352C]">{confirmed.name}</span> ({confirmed.phone})
              </div>
            </div>

            <button
              onClick={resetAndClose}
              className="px-8 py-3.5 rounded-full bg-gradient-to-r from-[#C89F45] via-[#F0D58C] to-[#C89F45] text-[#031E19] font-bold text-xs tracking-[0.16em] uppercase cursor-pointer"
            >
              Return to Arab Street
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#D4AF5A]">
                Complimentary Booking
              </span>
              <h3 className="font-display text-2xl sm:text-3xl text-[#F8F2E4] uppercase tracking-wide mt-1">
                {theme.content.reservationTitle}
              </h3>
            </div>

            {/* Seating selector */}
            <div>
              <label className="text-xs font-medium text-[#E9DFC8] block mb-2">
                Select Dining Space
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {spaces.map((space) => {
                  const active = space.id === spaceId;
                  return (
                    <button
                      key={space.id}
                      type="button"
                      onClick={() => setSpaceId(space.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0A463B] border-[#F0D58C] shadow-md'
                          : 'bg-[#031E19] border-[#D4AF5A]/20 hover:border-[#D4AF5A]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm text-[#F8F2E4]">{space.name}</span>
                        <span className="text-[10px] text-[#F0D58C]">{space.capacity}</span>
                      </div>
                      <p className="text-[11px] text-[#C8BEAA] mt-1 line-clamp-1">
                        {space.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date & Guests */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[#E9DFC8] flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#F0D58C]" /> Date
                </label>
                <input
                  type="date"
                  value={date}
                  min={today}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#031E19] border border-[#D4AF5A]/30 text-sm text-[#F8F2E4] focus:outline-none focus:border-[#F0D58C]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#E9DFC8] flex items-center gap-1.5 mb-1.5">
                  <Users className="w-3.5 h-3.5 text-[#F0D58C]" /> Party Size ({guests} Guests)
                </label>
                <input
                  type="range"
                  min={2}
                  max={maxGuests}
                  value={Math.min(guests, maxGuests)}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full accent-[#D4AF5A] mt-2 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#C8BEAA]">
                  <span>2</span>
                  <span>{Math.round(maxGuests / 2)}</span>
                  <span>{maxGuests}+</span>
                </div>
              </div>
            </div>

            {/* Time Slots */}
            <div>
              <label className="text-xs font-medium text-[#E9DFC8] flex items-center gap-1.5 mb-2">
                <Clock className="w-3.5 h-3.5 text-[#F0D58C]" /> Preferred Seating Time
              </label>
              <div className="flex flex-wrap gap-2">
                {timeSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                      timeSlot === slot
                        ? 'bg-[#D4AF5A] text-[#031E19] border-[#F0D58C]'
                        : 'bg-[#031E19] text-[#E9DFC8] border-[#D4AF5A]/25 hover:border-[#D4AF5A]'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {/* Occasion */}
            <div>
              <label className="text-xs font-medium text-[#E9DFC8] block mb-2">Occasion</label>
              <div className="flex flex-wrap gap-2">
                {occasions.map((occ) => (
                  <button
                    key={occ}
                    type="button"
                    onClick={() => setOccasion(occ)}
                    className={`px-3.5 py-1.5 rounded-full text-xs border transition-all cursor-pointer ${
                      occasion === occ
                        ? 'bg-[#0B4D40] text-[#F0D58C] border-[#F0D58C]'
                        : 'bg-[#031E19] text-[#C8BEAA] border-[#D4AF5A]/20'
                    }`}
                  >
                    {occ}
                  </button>
                ))}
              </div>
            </div>

            {/* Guest Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name *"
                className="px-4 py-3 rounded-xl bg-[#031E19] border border-[#D4AF5A]/30 text-sm text-[#F8F2E4] placeholder:text-[#C8BEAA]/45 focus:outline-none focus:border-[#F0D58C]"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile Number *"
                className="px-4 py-3 rounded-xl bg-[#031E19] border border-[#D4AF5A]/30 text-sm text-[#F8F2E4] placeholder:text-[#C8BEAA]/45 focus:outline-none focus:border-[#F0D58C]"
              />
            </div>

            <textarea
              rows={2}
              value={requests}
              onChange={(e) => setRequests(e.target.value)}
              placeholder="Special requests (e.g., pre-order Arab Street Spl Mix Mandi, birthday cake setup, high chair…)"
              className="w-full px-4 py-2.5 rounded-xl bg-[#031E19] border border-[#D4AF5A]/30 text-xs text-[#F8F2E4] placeholder:text-[#C8BEAA]/45 focus:outline-none focus:border-[#F0D58C]"
            />

            {error && (
              <p className="text-xs text-[#F6A58A] bg-[#C95F36]/15 border border-[#C95F36]/40 px-4 py-2 rounded-xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#C89F45] via-[#F0D58C] to-[#C89F45] text-[#031E19] font-bold text-xs tracking-[0.16em] uppercase shadow-[0_10px_28px_rgba(212,175,90,0.32)] hover:brightness-110 transition-all cursor-pointer"
            >
              Confirm Table Reservation
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
