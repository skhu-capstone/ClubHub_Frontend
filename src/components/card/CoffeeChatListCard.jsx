import { Link } from "react-router-dom";
import { ArrowUpRight, Building2 } from "lucide-react";
import { getProfileImageUrl } from "../../utils/imageUtils";
import SafeImage from "../common/SafeImage";

const DEFAULT_PROFILE_IMAGE = "https://placehold.co/168x168";

const ROLE_LABELS = {
  PRESIDENT: "대표",
  STAFF: "운영진",
  MEMBER: "부원",
};

const normalizeClub = (club, index) => {
  if (club && typeof club === "object") {
    const name = club.clubName ?? club.name ?? club.title ?? `동아리 ${index + 1}`;
    const rawRole = String(club.role ?? club.clubRole ?? "").toUpperCase();

    return {
      id: club.clubId ?? club.id ?? `${name}-${index}`,
      name,
      role: ROLE_LABELS[rawRole] ?? club.role ?? club.clubRole ?? "부원",
    };
  }

  const value = String(club ?? "").trim();
  if (!value) return null;

  const matched = value.match(/^(.*?)\s*\/\s*(PRESIDENT|STAFF|MEMBER)\s*$/i);
  if (!matched) {
    return { id: `${value}-${index}`, name: value, role: "부원" };
  }

  return {
    id: `${matched[1]}-${index}`,
    name: matched[1].trim(),
    role: ROLE_LABELS[matched[2].toUpperCase()],
  };
};

const normalizeClubs = (clubs) => {
  const values = Array.isArray(clubs) ? clubs : clubs ? [clubs] : [];
  return values.map(normalizeClub).filter(Boolean);
};

function CoffeeChatListCard({ name = "이름", headline = "", interest = "", clubs = [], image = DEFAULT_PROFILE_IMAGE, onClick, to, disabled = false }) {
  const clubItems = normalizeClubs(clubs);
  const Root = to && !disabled ? Link : "button";
  const rootProps = to && !disabled ? { to } : { type: "button", disabled, onClick: disabled ? undefined : onClick };
  return (
    <Root {...rootProps} aria-label={`${name} 커피챗 프로필 보기`} className={`browse-card grid w-full grid-cols-[4rem_minmax(0,1fr)] items-start gap-4 text-left sm:grid-cols-[5rem_minmax(0,1fr)] ${disabled ? "cursor-not-allowed text-theme-disabled" : "cursor-pointer"}`}>
      <SafeImage src={image} getSrc={getProfileImageUrl} alt={`${name} 프로필`} loading="lazy" referrerPolicy="no-referrer"
        className="aspect-square h-16 w-16 rounded-full object-cover sm:h-20 sm:w-20"
        fallback={<span className="flex aspect-square h-16 w-16 items-center justify-center rounded-full bg-theme-accent text-xl font-semibold text-theme-link sm:h-20 sm:w-20">{String(name).slice(0, 1) || "?"}</span>} />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <div className="flex items-start justify-between gap-2">
          <h2 className="browse-card-title">{name}</h2>
          <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-theme-link" aria-hidden="true" />
        </div>
        <p className="mt-2 text-sm leading-5 text-theme-secondary">{interest || "관심 분야 미설정"}</p>
        <p className="mt-2 line-clamp-2 text-base leading-6 text-theme-secondary">{headline || "아직 한 줄 소개가 없습니다."}</p>
      </div>
      <div className="col-span-2 min-w-0 border-t border-theme-border pt-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold leading-5 text-theme-secondary"><Building2 className="h-4 w-4" aria-hidden="true" />소속 동아리</p>
        {clubItems.length > 0 ? <ul className="flex flex-col gap-2">
          {clubItems.map((club) => <li key={club.id} className="flex min-w-0 items-start justify-between gap-3 text-sm leading-5">
            <span className="min-w-0 text-theme-secondary [overflow-wrap:anywhere]">{club.name}</span>
            <span className="shrink-0 rounded-full bg-theme-accent px-2 text-xs font-semibold leading-5 text-theme-link">{club.role}</span>
          </li>)}
        </ul> : <p className="text-sm leading-5 text-theme-muted">소속 동아리 없음</p>}
      </div>
    </Root>
  );
}

export default CoffeeChatListCard;
