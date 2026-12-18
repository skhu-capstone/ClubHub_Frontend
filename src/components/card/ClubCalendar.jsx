import { useEffect, useId, useState } from "react";
import Button from "../common/Button";
import InlineNotice from "../common/InlineNotice";
import FormFeedback from "../common/FormFeedback";
import EditInputLabel from "./EditInputLabel";
import { Trash2, X } from "lucide-react";
import AccessibleDialog from "../common/AccessibleDialog";
import { useQuery } from "@tanstack/react-query";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import {
  createClubEvent,
  deleteClubEvent,
  getClubEventDetail,
  getClubMonthlyEvents,
  updateClubEvent,
} from "../../services/calendarService";
import { getClubMembers } from "../../services/clubService";
import { useAuth } from "../../context/AuthContext";
import "./ClubCalendar.css";

const emptyForm = {
  title: "",
  start: "",
  end: "",
  description: "",
  location: "",
};

const MAX_EVENT_TITLE_LENGTH = 50;
const MAX_EVENT_DESCRIPTION_LENGTH = 500;
const MAX_EVENT_LOCATION_LENGTH = 100;

export default function ClubCalendar({ clubId, canManage = false }) {
  const targetClubId = Number(clubId);
  const isValidClubId = Number.isInteger(targetClubId) && targetClubId > 0;
  const { user: authUser, loading: authLoading } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const isAuthenticated = !!authUser && !!accessToken;
  const currentUserId = Number(authUser?.userId ?? authUser?.id);
  const [events, setEvents] = useState([]);
  const [visibleMonth, setVisibleMonth] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [modalMode, setModalMode] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");

  const isModalOpen = modalMode === "create" || modalMode === "edit";

  const { data: members = [], isLoading: isMembersLoading } = useQuery({
    queryKey: ["clubMembers", targetClubId],
    queryFn: () => getClubMembers(targetClubId),
    enabled: isAuthenticated && isValidClubId,
  });

  const myRole = members
    .find((member) => Number(member.userId ?? member.id) === currentUserId)
    ?.role?.trim()
    .toUpperCase();
  const canManageCalendar =
    canManage && ["PRESIDENT", "STAFF"].includes(myRole);

  useEffect(() => {
    if (!visibleMonth || authLoading) return;

    if (!isValidClubId) {
      setEvents([]);
      setIsError(false);
      setIsLoading(false);
      return;
    }

    if (!isAuthenticated) {
      setEvents([]);
      setIsError(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setIsError(false);

    getClubMonthlyEvents({
      clubId: targetClubId,
      year: visibleMonth.year,
      month: visibleMonth.month,
    })
      .then((data) => {
        setEvents(data.map(mapServerEventToCalendarEvent));
      })
      .catch((error) => {
        console.error(error);
        setIsError(true);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [authLoading, isAuthenticated, isValidClubId, targetClubId, visibleMonth]);

  const handleDatesSet = (info) => {
    const currentDate = info.view.currentStart;
    const nextVisibleMonth = {
      year: currentDate.getFullYear(),
      month: currentDate.getMonth() + 1,
    };

    setVisibleMonth((prev) =>
      prev?.year === nextVisibleMonth.year &&
      prev?.month === nextVisibleMonth.month
        ? prev
        : nextVisibleMonth
    );
  };

  const handleDateClick = (info) => {
    setSelectedDate(info.dateStr);

    if (window.matchMedia("(min-width: 768px)").matches && canManageCalendar) {
      openCreateModal(info.dateStr);
    }
  };

  const handleEventClick = (info) => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      const clickedDate = info.jsEvent.target
        .closest("[data-date]")
        ?.getAttribute("data-date");
      setSelectedDate(clickedDate || String(info.event.startStr).slice(0, 10));
      return;
    }

    openEditModal(info.event);
  };

  const selectedDateEvents = selectedDate
    ? events.filter((event) => isDateWithinEvent(selectedDate, event))
    : [];

  const openCreateModal = (selectedDate = "") => {
    if (!isAuthenticated || !isValidClubId || !canManageCalendar) return;

    setSelectedEvent(null);
    setFormError("");
    setForm({
      ...emptyForm,
      start: selectedDate,
      end: selectedDate,
    });
    setModalMode("create");
  };

  const openEditModal = async (calendarEvent) => {
    if (!isAuthenticated || !isValidClubId || !canManageCalendar) return;

    setFormError("");
    let eventData = null;

    try {
      eventData = mapServerEventToCalendarEvent(
        await getClubEventDetail({
          clubId: targetClubId,
          eventId: calendarEvent.id,
        })
      );
    } catch (error) {
      console.error(error);
      setIsError(true);
      return;
    }

    if (!eventData) return;

    setSelectedEvent(eventData);
    setForm({
      title: eventData.title ?? "",
      start: toDateInputValue(eventData.start),
      end: toDateInputValue(eventData.end ?? eventData.start),
      description: eventData.description ?? "",
      location: eventData.location ?? "",
    });
    setModalMode("edit");
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedEvent(null);
    setForm(emptyForm);
    setFormError("");
    setIsSubmitting(false);
  };

  const handleChange = (field, value) => {
    setFormError("");
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isAuthenticated) {
      setFormError("로그인이 필요합니다.");
      return;
    }

    if (!isValidClubId) {
      setFormError("잘못된 동아리 정보입니다.");
      return;
    }

    if (!canManageCalendar) {
      setFormError("일정 관리 권한이 없습니다.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      startAt: toStartDateTimeString(form.start),
      endAt: toEndDateTimeString(form.end || form.start),
      location: form.location.trim(),
    };

    if (!payload.title || !payload.startAt) {
      setFormError("제목과 시작일을 입력해주세요.");
      return;
    }

    if (payload.title.length > MAX_EVENT_TITLE_LENGTH) {
      setFormError(`제목은 ${MAX_EVENT_TITLE_LENGTH}자 이하로 입력해주세요.`);
      return;
    }

    if (payload.description.length > MAX_EVENT_DESCRIPTION_LENGTH) {
      setFormError(
        `메모는 ${MAX_EVENT_DESCRIPTION_LENGTH}자 이하로 입력해주세요.`
      );
      return;
    }

    if (payload.location.length > MAX_EVENT_LOCATION_LENGTH) {
      setFormError(`장소는 ${MAX_EVENT_LOCATION_LENGTH}자 이하로 입력해주세요.`);
      return;
    }

    if (form.end && form.end < form.start) {
      setFormError("종료일은 시작일보다 빠를 수 없습니다.");
      return;
    }

    setIsSubmitting(true);
    setFormError("");

    try {
      if (modalMode === "create") {
        const newEvent = await createClubEvent({
          clubId: targetClubId,
          event: payload,
        });
        setEvents((prev) => [...prev, mapServerEventToCalendarEvent(newEvent)]);
      }

      if (modalMode === "edit" && selectedEvent) {
        const updatedEvent = await updateClubEvent({
          clubId: targetClubId,
          eventId: selectedEvent.id,
          event: payload,
        });
        setEvents((prev) =>
          prev.map((eventItem) =>
            eventItem.id === selectedEvent.id
              ? mapServerEventToCalendarEvent(updatedEvent)
              : eventItem
          )
        );
      }

      closeModal();
    } catch (error) {
      console.error(error);
      setFormError(
        error.response?.data?.message || "일정 저장에 실패했습니다."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEvent) return;

    if (!isAuthenticated) {
      setFormError("로그인이 필요합니다.");
      return;
    }

    if (!isValidClubId) {
      setFormError("잘못된 동아리 정보입니다.");
      return;
    }

    if (!canManageCalendar) {
      setFormError("일정 관리 권한이 없습니다.");
      return;
    }

    const confirmed = window.confirm("이 일정을 삭제하시겠습니까?");
    if (!confirmed) return;

    setIsSubmitting(true);
    setFormError("");

    try {
      await deleteClubEvent({
        clubId: targetClubId,
        eventId: selectedEvent.id,
      });
      setEvents((prev) =>
        prev.filter((eventItem) => eventItem.id !== selectedEvent.id)
      );
      closeModal();
    } catch (error) {
      console.error(error);
      setFormError(
        error.response?.data?.message || "일정 삭제에 실패했습니다."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="club-calendar-wrap min-w-0 py-6">
      <div className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
          <div>
            <h2 className="ui-section-title">캘린더</h2>
            <p className="mt-1 text-sm text-theme-muted">
              동아리 일정을 확인하세요
            </p>
          </div>

          {isAuthenticated && isValidClubId && canManageCalendar && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="ui-button ui-button-primary shrink-0"
            >
              일정 추가
            </button>
          )}
        </div>

        {isLoading && (
          <p className="mb-3 text-sm text-theme-muted">
            일정을 불러오는 중입니다.
          </p>
        )}

        {isAuthenticated && isMembersLoading && (
          <p className="mb-3 text-sm text-theme-muted">
            일정 관리 권한을 확인하는 중입니다.
          </p>
        )}

        {isError && <InlineNotice type="error" className="mb-4"><p>일정을 불러오지 못했습니다.</p><Button variant="secondary" className="mt-3" onClick={() => setVisibleMonth((month) => month ? { ...month } : month)}>다시 시도</Button></InlineNotice>}
        {!isModalOpen && formError && <InlineNotice type="error" className="mb-4">{formError}</InlineNotice>}

        {!isValidClubId && (
          <p className="mb-3 text-sm text-red-500 dark:text-theme-danger">
            잘못된 동아리 정보입니다.
          </p>
        )}

        <FullCalendar
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          events={events}
          height="auto"
          dayMaxEvents={3}
          displayEventTime={false}
          fixedWeekCount={false}
          selectable={canManageCalendar}
          dateClick={handleDateClick}
          datesSet={handleDatesSet}
          eventClick={handleEventClick}
          dayCellDidMount={({ el }) => {
            el.tabIndex = 0;
            el.setAttribute("aria-label", el.getAttribute("data-date") || "날짜");
            el.onkeydown = (event) => {
              if ((event.key === "Enter" || event.key === " ") && event.target === el) {
                event.preventDefault(); handleDateClick({ dateStr: el.getAttribute("data-date") });
              }
            };
          }}
          dayCellWillUnmount={({ el }) => { el.onkeydown = null; }}
          dayCellClassNames={({ date }) => {
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
            return key === selectedDate ? ["calendar-selected-day"] : [];
          }}
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "",
          }}
          buttonText={{
            today: "Today",
          }}
        />

        {selectedDate && (
          <div className="mt-6 border-t border-theme-border pt-6 md:hidden" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-theme-text">
                {selectedDate.replaceAll("-", ".")} 일정
              </h3>
              {canManageCalendar && (
                <button type="button" onClick={() => openCreateModal(selectedDate)} className="ui-button ui-button-ghost">
                  일정 추가
                </button>
              )}
            </div>
            {selectedDateEvents.length === 0 ? (
              <p className="mt-3 text-sm text-theme-muted">등록된 일정이 없습니다.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {selectedDateEvents.map((event) => (
                  <li key={event.id} className="browse-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="break-words text-sm font-semibold text-theme-text">{event.title}</h4>
                        <p className="mt-1 text-xs text-theme-muted">
                          {formatEventPeriod(event.start, event.end)}
                        </p>
                      </div>
                      {canManageCalendar && (
                        <button type="button" onClick={() => openEditModal(event)} className="ui-button ui-button-secondary shrink-0">
                          수정
                        </button>
                      )}
                    </div>
                    {event.location && (
                      <p className="mt-2 break-words text-xs text-theme-secondary">
                        장소: {event.location}
                      </p>
                    )}
                    {event.description && (
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-5 text-theme-secondary">
                        {event.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {isModalOpen && (
        <EventModal
          mode={modalMode}
          form={form}
          onChange={handleChange}
          onClose={closeModal}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
          formError={formError}
          isSubmitting={isSubmitting}
        />
      )}
    </section>
  );
}

const mapServerEventToCalendarEvent = (event) => ({
  id: String(event.eventId),
  title: event.title ?? "",
  start: event.startAt,
  end: event.endAt,
  description: event.description ?? "",
  location: event.location ?? "",
  extendedProps: {
    description: event.description ?? "",
    location: event.location ?? "",
  },
});

const toStartDateTimeString = (date) => {
  if (!date) return "";
  return `${date}T00:00:00.000Z`;
};

const toEndDateTimeString = (date) => {
  if (!date) return "";
  return `${date}T23:59:59.000Z`;
};

const toDateInputValue = (dateTime) => {
  if (!dateTime) return "";
  return String(dateTime).slice(0, 10);
};

const formatEventPeriod = (start, end) => {
  const startDate = toDateInputValue(start).replaceAll("-", ".");
  const endDate = toDateInputValue(end).replaceAll("-", ".");

  if (!endDate || startDate === endDate) return startDate;
  return `${startDate} - ${endDate}`;
};

const isDateWithinEvent = (date, event) => {
  const startDate = toDateInputValue(event.start);
  const endDate = toDateInputValue(event.end || event.start);
  return date >= startDate && date <= endDate;
};

function EventModal({ mode, form, onChange, onClose, onDelete, onSubmit, formError, isSubmitting }) {
  const isEditMode = mode === "edit";
  const titleId = useId();
  const [initialForm] = useState(() => ({ ...form }));
  const requestClose = () => {
    if (isSubmitting) return;
    if (JSON.stringify(initialForm) !== JSON.stringify(form) && !window.confirm("작성 중인 일정을 취소하시겠습니까? 변경 내용은 저장되지 않습니다.")) return;
    onClose();
  };
  return <AccessibleDialog labelledBy={titleId} onClose={requestClose} isPending={isSubmitting} className="flex items-center justify-center">
    <form onSubmit={onSubmit} className="flex flex-col gap-6 p-4 lg:p-6" aria-busy={isSubmitting}>
      <header className="flex items-start justify-between gap-3">
        <div><h3 id={titleId} className="ui-section-title">{isEditMode ? "일정 수정" : "일정 추가"}</h3><p className="mt-2 text-sm leading-5 text-theme-muted">동아리 캘린더에 표시할 일정을 입력하세요</p></div>
        <Button size="icon" variant="ghost" onClick={requestClose} disabled={isSubmitting} aria-label="닫기" title="닫기"><X className="h-5 w-5" aria-hidden="true" /></Button>
      </header>
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-6">
        <legend className="sr-only">일정 정보</legend>
        <EditInputLabel data-dialog-initial-focus label="제목" value={form.title} onChange={(event) => onChange("title", event.target.value)} maxLength={MAX_EVENT_TITLE_LENGTH} required placeholder="예) 정기 회의" helpText={`${form.title.length}/${MAX_EVENT_TITLE_LENGTH}`} disabled={isSubmitting} />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <EditInputLabel label="시작일" type="date" value={form.start} onChange={(event) => onChange("start", event.target.value)} required disabled={isSubmitting} />
          <EditInputLabel label="종료일" type="date" value={form.end} min={form.start} onChange={(event) => onChange("end", event.target.value)} disabled={isSubmitting} />
        </div>
        <EditInputLabel label="메모" textarea rows={4} value={form.description} onChange={(event) => onChange("description", event.target.value)} maxLength={MAX_EVENT_DESCRIPTION_LENGTH} placeholder="일정 내용을 입력하세요" helpText={`${form.description.length}/${MAX_EVENT_DESCRIPTION_LENGTH}`} disabled={isSubmitting} />
        <EditInputLabel label="장소" value={form.location} onChange={(event) => onChange("location", event.target.value)} maxLength={MAX_EVENT_LOCATION_LENGTH} placeholder="예) 미가엘관 M301" helpText={`${form.location.length}/${MAX_EVENT_LOCATION_LENGTH}`} disabled={isSubmitting} />
      </fieldset>
      <FormFeedback message={formError} />
      <footer className="flex flex-col-reverse gap-3 border-t border-theme-border pt-6 sm:flex-row sm:justify-between">
        {isEditMode ? <Button variant="danger" onClick={onDelete} disabled={isSubmitting}><Trash2 className="h-4 w-4" aria-hidden="true" />삭제</Button> : <span />}
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Button variant="secondary" onClick={requestClose} disabled={isSubmitting}>취소</Button>
          <Button type="submit" pending={isSubmitting}>{isSubmitting ? "처리 중..." : isEditMode ? "저장" : "추가"}</Button>
        </div>
      </footer>
    </form>
  </AccessibleDialog>;
}
