import { getProfileImageUrl, DEFAULT_PROFILE_IMAGE } from "../../utils/imageUtils";
import SafeImage from "../common/SafeImage";

const roleText = {
  PRESIDENT: "대표",
  STAFF: "운영진",
  MEMBER: "동아리 부원",
};

const roleStyle = {
  대표: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
  운영진: "bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300",
  "동아리 부원": "bg-slate-100 text-slate-600 dark:bg-theme-hover dark:text-theme-secondary",
};

const normalizeClub = (club, index) => {
  if (club && typeof club === "object") {
    const name = club.clubName ?? club.name ?? club.title ?? `동아리 ${index + 1}`;
    const rawRole = String(club.role ?? club.clubRole ?? "MEMBER").toUpperCase();
    return { id: club.clubId ?? club.id ?? `${name}-${index}`, name, role: roleText[rawRole] ?? "동아리 부원" };
  }

  const value = String(club ?? "").trim();
  if (!value) return null;
  const matched = value.match(/^(.*?)\s*\/\s*(PRESIDENT|STAFF|MEMBER)\s*$/i);

  return matched
    ? { id: `${matched[1]}-${index}`, name: matched[1].trim(), role: roleText[matched[2].toUpperCase()] }
    : { id: `${value}-${index}`, name: value, role: "동아리 부원" };
};

function MyPageCard({
  plain = false,
  compact = false,
  name = "이름", // name 받아옴
  email, // email 받아옴
  schoolEmail, // schoolEmail 받아옴
  clubName = "", // clubs 받아옴
  image = DEFAULT_PROFILE_IMAGE, // profileImage 받아옴
}) {
  const clubItems = (Array.isArray(clubName) ? clubName : clubName ? [clubName] : [])
    .map(normalizeClub)
    .filter(Boolean);

  if (plain || compact) return (
    <div className="flex min-w-0 items-start gap-4 border-y border-theme-border py-6">
      <SafeImage src={image} getSrc={getProfileImageUrl} alt={`${name} 프로필 이미지`} referrerPolicy="no-referrer"
        className="h-20 w-20 shrink-0 rounded-full object-cover"
        fallback={<span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-theme-accent text-xl font-semibold text-theme-link">{String(name).slice(0, 1)}</span>} />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold leading-7 text-theme-text [overflow-wrap:anywhere]">{name}</h2>
        {email && <p className="mt-2 text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">{email}</p>}
        {schoolEmail && <p className="mt-2 text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">{schoolEmail}</p>}
        {clubItems.length > 0 ? <ul className="mt-3 flex flex-col gap-2">
          {clubItems.map((club) => <li key={club.id} className="flex min-w-0 flex-wrap items-center gap-2 text-sm leading-5 text-theme-secondary"><span className="[overflow-wrap:anywhere]">{club.name}</span><span className="rounded-full bg-theme-accent px-2 text-xs font-semibold leading-5 text-theme-link">{club.role}</span></li>)}
        </ul> : <p className="mt-3 text-sm text-theme-muted">소속 동아리 없음</p>}
      </div>
    </div>
  );

  return (
    <div className={`relative flex items-center justify-start overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0px_4px_14px_rgba(15,23,42,0.07)] dark:border-theme-border dark:bg-theme-surface dark:shadow-theme-shadow ${compact ? "w-full gap-4 px-4 py-5 sm:gap-6 sm:px-6 sm:py-7 md:gap-8 md:px-9 md:py-8" : "w-full max-w-225 gap-6 px-6 py-8 md:gap-10 md:px-12 md:py-10"}`}>
      <span className="absolute inset-y-0 left-0 w-1.5 bg-sky-600 dark:bg-theme-primary" aria-hidden="true" />
      
      {/* 프로필 이미지 */}
      <SafeImage
        className={`shrink-0 rounded-full border-4 border-sky-50 object-cover shadow-sm dark:border-theme-border ${compact ? "h-20 w-20 sm:h-28 sm:w-28 md:h-36 md:w-36" : "h-28 w-28 md:h-52 md:w-52"}`}
        src={image}
        fallbackSrc={DEFAULT_PROFILE_IMAGE}
        getSrc={getProfileImageUrl}
        alt={`${name} 프로필 이미지`}
        referrerPolicy="no-referrer"
        fallback={
          <div className={`shrink-0 rounded-full bg-zinc-300 dark:bg-theme-disabled-bg ${compact ? "h-20 w-20 sm:h-28 sm:w-28 md:h-36 md:w-36" : "h-28 w-28 md:h-52 md:w-52"}`} />
        }
      />

      <div className={`flex min-w-0 flex-1 flex-col items-start justify-center ${compact ? "gap-1.5 text-sm leading-5 sm:gap-2 sm:text-base md:gap-3 md:text-lg md:leading-7" : "gap-3 text-base leading-6 md:gap-5 md:text-2xl md:leading-8"}`}>

        {/* 이름 */}
        <div className="max-w-full break-words text-lg font-bold text-gray-900 dark:text-theme-text sm:text-xl">
          {name}
        </div>

        {/* 이메일 */}
        {email && ( // 이메일 무조건 받을 거라 이 조건이 필요한지 고민해야 함
          <div className="max-w-full break-all text-sm font-normal text-slate-600 dark:text-theme-secondary sm:text-base">
            {email}
          </div>
        )}

        {/* 학교 이메일 */}
        {schoolEmail && ( // 학교 이메일도 무조건 받을 거라 이 조건이 필요한지 고민해야 함 (인증에 필요)
          <div className="max-w-full break-all text-sm font-normal text-slate-600 dark:text-theme-secondary sm:text-base">
            {schoolEmail}
          </div>
        )}

        {/* 동아리 / 역할(대표, 동아리부원 등) */}
        {clubItems.length > 0 ? (
          <div className="flex max-w-full flex-wrap gap-2">
            {clubItems.map((club) => (
              <span key={club.id} className="inline-flex max-w-full overflow-hidden rounded-lg border border-slate-200 text-xs dark:border-theme-border sm:text-sm">
                <span className="min-w-0 max-w-44 flex-1 truncate bg-white px-2.5 py-1.5 font-medium text-slate-700 dark:bg-theme-surface dark:text-theme-text sm:max-w-64">{club.name}</span>
                <span className={`shrink-0 border-l border-slate-200 px-2 py-1.5 font-semibold dark:border-theme-border ${roleStyle[club.role] ?? roleStyle["동아리 부원"]}`}>{club.role}</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="text-sm font-normal text-slate-500 dark:text-theme-muted">소속 동아리 없음</div>
        )}
      </div>
    </div>
  );
}

export default MyPageCard;
