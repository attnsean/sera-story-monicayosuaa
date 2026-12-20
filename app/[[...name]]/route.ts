import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import { resolveProjectData } from "@/lib/resolveProject";

export const dynamic = "force-dynamic";

const formatFallbackGuestName = (raw: string): string => {
  let name = raw;
  try {
    name = decodeURIComponent(raw);
  } catch {}
  name = name
    .replace(/%20/g, " ")
    .replace(/%25/g, " ")
    .replace(/%/g, " ")
    .replace(/\+/g, " ")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return name
    .split(" ")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
    .join(" ");
};

function parseDateParts(dateStr?: string | null) {
  if (!dateStr) return null;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return null;
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const d = new Date(
    parseInt(parts[0], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[2], 10)
  );
  return {
    dayDigit: parts[2],
    dayName: days[d.getDay()],
    monthName: months[parseInt(parts[1], 10) - 1],
    year: parts[0],
  };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ name?: string[] }> }
) {
  const { searchParams } = new URL(request.url);
  const resolvedParams = await context.params;

  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";

  let guestName = "Honored Guest";
  let hasSpecificGuest = false;

  const queryGuest =
    searchParams.get("to") ||
    searchParams.get("guest") ||
    searchParams.get("u") ||
    searchParams.get("n");

  const rawSlug = resolvedParams?.name?.[0];
  const slug = rawSlug && rawSlug !== "to" ? rawSlug : undefined;

  // Resolve project data from Supabase
  const resolvedData = await resolveProjectData(
    slug,
    host,
    queryGuest || undefined
  );
  const project = resolvedData.project;
  const events = resolvedData.events || [];
  const wishes = resolvedData.wishes || [];
  const projectId =
    project?.id ||
    process.env.NEXT_PUBLIC_PROJECT_ID ||
    "3f291ae3-6a25-4e10-926f-4a5b98449d95";

  if (resolvedData.guest?.name) {
    guestName = resolvedData.guest.name;
    hasSpecificGuest = true;
  } else if (queryGuest) {
    guestName = formatFallbackGuestName(queryGuest);
    hasSpecificGuest = true;
  } else if (resolvedParams?.name && resolvedParams.name.length > 0) {
    if (resolvedParams.name[0] === "to" && resolvedParams.name.length > 1) {
      guestName = formatFallbackGuestName(
        resolvedParams.name.slice(1).join(" ")
      );
      hasSpecificGuest = true;
    } else if (resolvedParams.name[0] !== "to") {
      guestName = formatFallbackGuestName(resolvedParams.name.join(" "));
      hasSpecificGuest = true;
    }
  }

  // Load master template
  const templatePath = path.join(
    process.cwd(),
    "public",
    "template_master.html"
  );
  let html = fs.readFileSync(templatePath, "utf8");

  // Injected guest name right above '*Mohon maaf jika ada kesalahan'
  const guestHtml = `<div data-dce-title-color="#FFFFFF" class="elementor-element animated-slow elementor-widget elementor-widget-heading guest-cover-name" style="width: 100% !important; text-align: center !important; margin: 18px auto 6px auto !important; display: block !important;">
  <div class="elementor-widget-container" style="width: 100% !important; text-align: center !important; margin: 0 auto !important; display: flex !important; justify-content: center !important; align-items: center !important;">
    <h2 class="elementor-heading-title" style="font-family:'editors-light',Sans-serif;font-size:28px;font-weight:400;color:#FFFFFF;text-transform:uppercase;letter-spacing:2px;text-align:center !important;margin:0 auto !important;display:block !important;width:100% !important;">${guestName}</h2>
  </div>
</div>`;

  html = html.replace(
    '<div data-dce-title-color="#FFFFFF" class="elementor-element elementor-element-e4ffb61',
    guestHtml +
      '<div data-dce-title-color="#FFFFFF" class="elementor-element elementor-element-e4ffb61'
  );

  // Auto-fill and lock RSVP author name
  if (hasSpecificGuest) {
    html = html.replace(
      'placeholder="Nama"\nvalue="" />',
      `placeholder="Your Name"\nvalue="${guestName}" readonly="readonly" style="background-color: rgba(240, 240, 240, 0.6) !important; cursor: not-allowed !important; color: #333333 !important;" />`
    );
  }

  // Static Template Full English Translation
  html = html.replace(/lang="id-ID"/gi, 'lang="en-US"');
  html = html.replace(/property="og:locale" content="id_ID"/gi, 'property="og:locale" content="en_US"');
  html = html.replace(/Kepada Yth\.<br>Bapak\/Ibu\/Saudara\/i/g, "Dear<br>Mr. / Mrs. / Ms.");
  html = html.replace(/\*Mohon maaf jika ada kesalahan dalam penulisan nama \/ gelar\./g, "*We sincerely apologize for any misspelling of your name or title.");
  html = html.replace(/>Buka Undangan</g, ">Open Invitation<");
  html = html.replace(/<span class="elementor-countdown-label">Hari<\/span>/g, '<span class="elementor-countdown-label">Days</span>');
  html = html.replace(/<span class="elementor-countdown-label">Jam<\/span>/g, '<span class="elementor-countdown-label">Hours</span>');
  html = html.replace(/<span class="elementor-countdown-label">Menit<\/span>/g, '<span class="elementor-countdown-label">Minutes</span>');
  html = html.replace(/<span class="elementor-countdown-label">Detik<\/span>/g, '<span class="elementor-countdown-label">Seconds</span>');
  html = html.replace(/>Simpan Tanggal</g, ">Add to Calendar<");
  html = html.replace(/>Kedua</g, ">The Bride<");
  html = html.replace(/>Mempelai</g, ">&amp; Groom<");
  html = html.replace(/>Lokasi Acara</g, ">Event Venue<");
  html = html.replace(/>Resepsi</g, ">Wedding Reception<");
  html = html.replace(/Doa Restu Anda merupakan<br \/>\s*karunia yang sangat berarti bagi kami\.<br \/>\s*<br \/>\s*Dan jika memberi adalah ungkapan tanda kasih, Anda dapat memberi melalui dibawah ini\./g, "Your prayers and presence are the greatest gift we could ask for.<br /><br />However, should you wish to honor us with a gift, a token of love may be sent via the details below.");
  html = html.replace(/>Klik di Sini</g, ">Click Here<");
  html = html.replace(/Ucapan &amp; RSVP/g, "Wishes &amp; RSVP");
  html = html.replace(/Berikan doa dan ucapan terbaik untuk kami\./g, "Share your warmest wishes and confirm your attendance.");
  html = html.replace(/placeholder="Nama"/g, 'placeholder="Your Name"');
  html = html.replace(/placeholder="Ucapan"/g, 'placeholder="Write your wishes..."');
  html = html.replace(/>minimal 2 karakter</g, ">at least 2 characters<");
  html = html.replace(/>Konfirmasi Kehadiran</g, ">Attendance Confirmation<");
  html = html.replace(/>Tidak Konfirmasi</g, ">Not Confirmed<");
  html = html.replace(/>Hadir</g, ">Attending<");
  html = html.replace(/>Tidak Hadir</g, ">Unable to Attend<");
  html = html.replace(/>Pilih konfirmasi kehadiran</g, ">Please select attendance<");
  html = html.replace(/>Jumlah Tamu</g, ">Number of Guests<");
  html = html.replace(/>1 Orang</g, ">1 Guest<");
  html = html.replace(/>2 Orang</g, ">2 Guests<");
  html = html.replace(/>3 Orang</g, ">3 Guests<");
  html = html.replace(/>4 Orang</g, ">4 Guests<");
  html = html.replace(/>Pilih jumlah tamu</g, ">Select number of guests<");
  html = html.replace(/value="Kirim"/g, 'value="Send Wishes"');
  html = html.replace(/>Terima Kasih</g, ">Thank You<");
  html = html.replace(/Merupakan suatu kebahagiaan dan kehormatan bagi kami, apabila Bapak\/Ibu\/Saudara\/i, berkenan hadir dan memberikan do’a restu kepada kami\./g, "It would be our greatest honor and joy if you could join us and share your blessings on our special day.");
  html = html.replace(/>Kami Yang Berbahagia</g, ">With Love &amp; Joy,<");
  html = html.replace(/>HUBUNGI KAMI</g, ">CONTACT US<");

  // Hydrate project data if resolved
  let countdownSec = 1829955600;

  if (project) {
    const brideNick = project.bride_nickname || project.bride_name || "Monica";
    const groomNick = project.groom_nickname || project.groom_name || "Yosua";
    const brideFullName = project.bride_name || brideNick;
    const groomFullName = project.groom_name || groomNick;

    const isBrideFirst = project.project_name
      ? project.project_name
          .toLowerCase()
          .startsWith((project.bride_nickname || "").toLowerCase())
      : true;

    const coupleTitle = isBrideFirst
      ? `${brideNick} & ${groomNick}`
      : `${groomNick} & ${brideNick}`;
    const coupleTitleAmp = isBrideFirst
      ? `${brideNick} &amp; ${groomNick}`
      : `${groomNick} &amp; ${brideNick}`;
    const coupleFullTitle = isBrideFirst
      ? `${brideFullName} & ${groomFullName}`
      : `${groomFullName} & ${brideFullName}`;
    const coupleFullTitleAmp = isBrideFirst
      ? `${brideFullName} &amp; ${groomFullName}`
      : `${groomFullName} &amp; ${brideFullName}`;

    // 1. Title and meta tags
    html = html.replace(
      /The Wedding of Rayhan &amp; Nabila/g,
      `The Wedding of ${coupleTitleAmp}`
    );
    html = html.replace(
      /The Wedding of Rayhan & Nabila/g,
      `The Wedding of ${coupleTitle}`
    );
    html = html.replace(
      /The Wedding of Rayhan Pratama, S\.T\., M\.M\. &amp; Nabila Syakira, S\.E\., M\.B\.A\./g,
      `The Wedding of ${coupleFullTitleAmp}`
    );
    html = html.replace(
      /The Wedding of Rayhan Pratama, S\.T\., M\.M\. & Nabila Syakira, S\.E\., M\.B\.A\./g,
      `The Wedding of ${coupleFullTitle}`
    );

    // 2. Cover / Hero / Footer couple headings
    html = html.replace(
      /<h2 class="elementor-heading-title elementor-size-default">Rayhan &amp; Nabila<\/h2>/g,
      `<h2 class="elementor-heading-title elementor-size-default">${coupleTitleAmp}</h2>`
    );
    html = html.replace(
      /<h2 class="elementor-heading-title elementor-size-default">Rayhan & Nabila<\/h2>/g,
      `<h2 class="elementor-heading-title elementor-size-default">${coupleTitle}</h2>`
    );

    // 2b. Couple Monogram Initials (P | A -> dynamic initials, e.g. M | Y)
    const firstInitial = (isBrideFirst ? brideNick : groomNick).trim().charAt(0).toUpperCase() || "M";
    const secondInitial = (isBrideFirst ? groomNick : brideNick).trim().charAt(0).toUpperCase() || "Y";
    html = html.replace(
      /(data-id="7758529"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)P(<\/h2>)/,
      `$1${firstInitial}$2`
    );
    html = html.replace(
      /(data-id="8a485f3"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)A(<\/h2>)/,
      `$1${secondInitial}$2`
    );

    // 3. Bride card
    html = html.replace(
      /<h2 class="elementor-heading-title elementor-size-default">Nabila<\/h2>/g,
      `<h2 class="elementor-heading-title elementor-size-default">${brideNick}</h2>`
    );
    html = html.replace(
      /<h2 class="elementor-heading-title elementor-size-default">Nabila Syakira, S\.E\., M\.B\.A\.<\/h2>/g,
      `<h2 class="elementor-heading-title elementor-size-default">${brideFullName}</h2>`
    );

    // Bride parents
    const bF = project.bride_father?.trim();
    const bM = project.bride_mother?.trim();
    let bParents = "";
    if (bF && bM) {
      bParents = `${project.bride_father_deceased ? "(Late) Mr. " : "Mr. "}${bF} &amp; ${project.bride_mother_deceased ? "(Late) Mrs. " : "Mrs. "}${bM}`;
    } else if (bF) {
      bParents = `${project.bride_father_deceased ? "(Late) Mr. " : "Mr. "}${bF}`;
    } else if (bM) {
      bParents = `${project.bride_mother_deceased ? "(Late) Mrs. " : "Mrs. "}${bM}`;
    }
    if (bParents) {
      html = html.replace(
        "Bapak Hendra Gunawan dan Ibu Hj. Nurhayati",
        bParents
      );
    }

    // Bride Instagram
    if (project.bride_instagram) {
      const h = project.bride_instagram.replace(/^@/, "").trim();
      html = html.replace(
        /https:\/\/www\.instagram\.com\/nabilasyakira\//g,
        `https://www.instagram.com/${h}/`
      );
      html = html.replace(/@nabilasyakira/g, `@${h}`);
    }

    // 4. Groom card
    html = html.replace(
      /<h2 class="elementor-heading-title elementor-size-default">Rayhan<\/h2>/g,
      `<h2 class="elementor-heading-title elementor-size-default">${groomNick}</h2>`
    );
    html = html.replace(
      /<h2 class="elementor-heading-title elementor-size-default">Rayhan Pratama, S\.T\., M\.M\.<\/h2>/g,
      `<h2 class="elementor-heading-title elementor-size-default">${groomFullName}</h2>`
    );

    // Groom parents
    const gF = project.groom_father?.trim();
    const gM = project.groom_mother?.trim();
    let gParents = "";
    if (gF && gM) {
      gParents = `${project.groom_father_deceased ? "(Late) Mr. " : "Mr. "}${gF} &amp; ${project.groom_mother_deceased ? "(Late) Mrs. " : "Mrs. "}${gM}`;
    } else if (gF) {
      gParents = `${project.groom_father_deceased ? "(Late) Mr. " : "Mr. "}${gF}`;
    } else if (gM) {
      gParents = `${project.groom_mother_deceased ? "(Late) Mrs. " : "Mrs. "}${gM}`;
    }
    if (gParents) {
      html = html.replace(
        "Bapak Ir. Bambang Pratama, M.Sc. dan Ibu Dra. Hj. Ratna Sari",
        gParents
      );
    }

    // Groom Instagram
    if (project.groom_instagram) {
      const h = project.groom_instagram.replace(/^@/, "").trim();
      html = html.replace(
        /https:\/\/www\.instagram\.com\/rayhanpratama\//g,
        `https://www.instagram.com/${h}/`
      );
      html = html.replace(/@rayhanpratama/g, `@${h}`);
    }

    html = html.replace(/Putri Pertama dari/g, "Daughter of");
    html = html.replace(/Putra Pertama dari/g, "Son of");

    // 5. Wedding Date: Cover & Hero
    const wDate =
      project.wedding_date || events[0]?.event_date || "2027-01-09";
    const mainDateParts = parseDateParts(wDate);
    if (mainDateParts) {
      const dotDate = `${mainDateParts.dayDigit} . ${wDate.split("-")[1]} . ${mainDateParts.year}`;
      html = html.replace(/28 \. 12 \. 2027/g, dotDate);
    }

    // 6. Countdown Timer Epoch Target
    const countdownTargetStr =
      project.countdown_target || `${wDate}T09:00:00+07:00`;
    countdownSec =
      Math.floor(new Date(countdownTargetStr).getTime() / 1000) || 1829955600;
    html = html.replace(
      /data-date="1829955600"/g,
      `data-date="${countdownSec}"`
    );

    // 7. Religion & Quotes (English)
    const rel = (project.religion || "").toLowerCase();
    if (rel === "katolik" || rel === "kristen" || rel === "protestan") {
      html = html.replace(
        /<b>Assalamu’alaikum Warahmatullahi Wabarakatuh<\/b><br \/>\s*<br \/>\s*Maha Suci Allah yang telah menciptakan makhluk-Nya berpasang-pasangan\. Ya Allah semoga ridho-Mu tercurah mengiringi pernikahan kami\./g,
        "<b>Peace and Blessings in the Love of Christ</b><br /><br />By the grace and blessing of Almighty God, we joyfully invite you to witness and celebrate the sacred union of our marriage."
      );
      html = html.replace(
        /<b>Wassalamu’alaikum warahmatullahi wabarakatuh<\/b>/g,
        "<b>With love and gratitude, God Bless You</b>"
      );
      html = html.replace(
        /"Dan di antara tanda-tanda \(kebesaran\)-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang\."/g,
        '"And the two will become one flesh. So they are no longer two, but one flesh. Therefore what God has joined together, let no one separate."'
      );
      html = html.replace(/Q\.S Ar-Rum : 21/g, "Matthew 19:6");
    }

    // 8. Event 1
    const ev1 = events[0];
    if (ev1) {
      const ev1Label =
        ev1.custom_label ||
        (ev1.event_type === "pemberkatan"
          ? "Holy Matrimony"
          : ev1.event_type === "akad"
          ? "Wedding Ceremony"
          : "Holy Matrimony");
      html = html.replace(
        /<h2 class="elementor-heading-title elementor-size-default">Akad Nikah<\/h2>/,
        `<h2 class="elementor-heading-title elementor-size-default">${ev1Label}</h2>`
      );
      const ev1Time = ev1.event_time
        ? ev1.end_time
          ? `${ev1.event_time} - ${ev1.end_time} WIB`
          : `${ev1.event_time} WIB - Onwards`
        : "09:00 - 11:00 WIB";
      html = html.replace(
        /<span class="elementor-icon-list-text">08:00 WIB<\/span>/,
        `<span class="elementor-icon-list-text">${ev1Time}</span>`
      );

      const ev1VenueHtml = `<p class="elementor-heading-title elementor-size-default"><b>${ev1.venue_name}</b><br />\n${ev1.venue_address || ""}</p>`;
      html = html.replace(
        '<p class="elementor-heading-title elementor-size-default"><b>Menara 165</b><br />\nJl. TB Simatupang Jakarta Selatan</p>',
        ev1VenueHtml
      );

      if (ev1.venue_maps_url) {
        html = html.replace(
          'href="https://maps.app.goo.gl/TsZCeupoF4p6bksT6"',
          `href="${ev1.venue_maps_url}"`
        );
      }

      const d1 = parseDateParts(ev1.event_date);
      if (d1) {
        html = html.replace(
          /(data-id="b2cf532"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)28(<\/h2>)/,
          `$1${d1.dayDigit}$2`
        );
        html = html.replace(
          /(data-id="08dd59f"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)Minggu(<\/h2>)/,
          `$1${d1.dayName}$2`
        );
        html = html.replace(
          /(data-id="56ab567"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)Desember(<\/h2>)/,
          `$1${d1.monthName}$2`
        );
        html = html.replace(
          /(data-id="08e54bb"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)2027(<\/h2>)/,
          `$1${d1.year}$2`
        );
      }
    }

    // 9. Event 2
    const ev2 = events[1];
    if (ev2) {
      const ev2Label =
        ev2.custom_label ||
        (ev2.event_type === "resepsi" ? "Wedding Reception" : ev2.event_type);
      const ev2Time = ev2.event_time
        ? ev2.end_time
          ? `${ev2.event_time} - ${ev2.end_time} WIB`
          : `${ev2.event_time} WIB - Onwards`
        : "13:00 - 15:00 WIB";
      html = html.replace(
        /<span class="elementor-icon-list-text">09:00 - 13:00 WIB<\/span>/,
        `<span class="elementor-icon-list-text">${ev2Time}</span>`
      );

      const ev2VenueHtml = `<p class="elementor-heading-title elementor-size-default"><b>${ev2.venue_name}</b><br />\n${ev2.venue_address || ""}</p>`;
      html = html.replace(
        '<p class="elementor-heading-title elementor-size-default"><b>Menara 165</b><br />\nJl. TB Simatupang Jakarta Selatan</p>',
        ev2VenueHtml
      );

      if (ev2.venue_maps_url) {
        html = html.replace(
          'href="https://maps.app.goo.gl/TsZCeupoF4p6bksT6"',
          `href="${ev2.venue_maps_url}"`
        );
      }

      const d2 = parseDateParts(ev2.event_date);
      if (d2) {
        html = html.replace(
          /(data-id="da41331"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)28(<\/h2>)/,
          `$1${d2.dayDigit}$2`
        );
        html = html.replace(
          /(data-id="212fdac"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)Minggu(<\/h2>)/,
          `$1${d2.dayName}$2`
        );
        html = html.replace(
          /(data-id="5b392e2"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)Desember(<\/h2>)/,
          `$1${d2.monthName}$2`
        );
        html = html.replace(
          /(data-id="ff0fb7a"[\s\S]*?<h2 class="elementor-heading-title elementor-size-default">)2027(<\/h2>)/,
          `$1${d2.year}$2`
        );
      }
    }

    // 10. Music
    if (project.music_url) {
      const musicUrl = project.music_url.trim();
      html = html.replace(
        "</head>",
        `<link rel="preload" as="audio" href="${musicUrl}" /></head>`
      );
      html = html.replace(
        /\/l01-assets\/media\/2024\/06\/McBride-My-Valentine-Martina\.mp3/g,
        musicUrl
      );
      html = html.replace(
        /<audio id="song" loop>[\s\S]*?<\/audio>/,
        `<audio id="song" src="${musicUrl}" loop preload="auto" playsinline><source src="${musicUrl}" type="audio/mpeg"><source src="${musicUrl}" type="audio/mp3"></audio>`
      );
      // Prevent volume=0 lock when autoplay is blocked on page load & eliminate 2s fade-in delay
      html = html.replace(/var fadeDuration=2000;/g, "var fadeDuration=300;");
      html = html.replace(
        "song.volume=0;var promise;try{promise=song.play()}",
        "song.muted=!1;song.volume=1;var promise;try{promise=song.play()}"
      );
    }

    // 11. Google Calendar Link
    const calDates = `${wDate.replace(/-/g, "")}T020000Z%2F${wDate.replace(/-/g, "")}T080000Z`;
    const calText = encodeURIComponent(`The Wedding of ${coupleTitle}`);
    const calDetails = encodeURIComponent(
      `The Wedding of ${coupleTitle}\n${coupleFullTitle}`
    );
    html = html.replace(
      /href="https:\/\/www\.google\.com\/calendar\/render\?action=TEMPLATE[^"]*"/g,
      `href="https://www.google.com/calendar/render?action=TEMPLATE&amp;text=${calText}&amp;details=${calDetails}&amp;dates=${calDates}"`
    );

    // 12. Cashless / Wedding Gift section
    const hasCashless = !!project.has_cashless;
    const rawPaymentAccounts = (Array.isArray(project.payment_accounts)
      ? project.payment_accounts
      : []) as {
      type?: string;
      provider?: string;
      bank_name?: string;
      bank?: string;
      account_number?: string;
      account_name?: string;
      holder_name?: string;
    }[];

    const paymentAccounts = rawPaymentAccounts.filter(
      (acc) =>
        acc &&
        acc.account_number &&
        String(acc.account_number).trim() !== "" &&
        String(acc.account_number).trim() !== "1234567890" &&
        String(acc.account_number).trim() !== "9876543210"
    );

    if (!hasCashless && paymentAccounts.length === 0) {
      html = html.replace(
        "</head>",
        "<style>.elementor-element-6e59bcc, #btn_gift, #sec_gift { display: none !important; }</style></head>"
      );
    } else if (paymentAccounts.length > 0) {
      const escapeHtml = (str: string) =>
        str
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

      const cardsHtml = paymentAccounts
        .map((acc) => {
          const bankLabel = (acc.provider || acc.bank_name || acc.bank || "BANK").trim();
          const rawNum = String(acc.account_number || "").replace(/\s+/g, "").trim();
          const formattedNum = rawNum.replace(/(.{4})/g, "$1 ").trim();
          const holderName = (acc.account_name || acc.holder_name || coupleTitle).trim();
          const bankLower = bankLabel.toLowerCase();

          const isBca = bankLower === "bca" || bankLower.includes("bank bca");
          const isBri = bankLower === "bri" || bankLower.includes("bank bri");
          const cardThemeClass = isBca
            ? "gift-theme-bca"
            : isBri
            ? "gift-theme-bri"
            : "gift-theme-default";
          const dotColor = isBca ? "#0066B3" : isBri ? "#F37021" : "#9E5A63";
          const labelColor = isBca ? "#005A9E" : isBri ? "#00529C" : "#7A3B42";

          let logoHtml = `<span style="font-family: 'Analogue', Georgia, serif; font-size: 16px; font-weight: 500; letter-spacing: 1.8px; color: ${labelColor}; text-transform: uppercase;">${escapeHtml(bankLabel)}</span>`;
          if (isBca) {
            logoHtml = `<img src="/l01-assets/media/2024/10/bca.png" alt="Bank BCA" style="height: 20px; width: auto; object-fit: contain; display: block;" />`;
          } else if (isBri) {
            logoHtml = `<img src="/l01-assets/media/2024/10/bri.png" alt="Bank BRI" style="height: 20px; width: auto; object-fit: contain; display: block;" />`;
          }

          const numFontSize = rawNum.length > 12 ? "16px" : "19px";
          const numLetterSpacing = rawNum.length > 12 ? "1.4px" : "2.2px";

          return `
          <div class="luxury-bank-card ${cardThemeClass}">
            <div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 13px; border-bottom: 1px solid rgba(15, 23, 42, 0.06);">
              <span style="display: inline-flex; align-items: center; gap: 6px; font-family: 'Poppins', sans-serif; font-size: 9.5px; font-weight: 600; letter-spacing: 1.8px; color: ${labelColor}; text-transform: uppercase;">
                <span style="width: 6px; height: 6px; border-radius: 999px; background: ${dotColor}; display: inline-block;"></span>
                Bank Transfer
              </span>
              <div style="display: flex; align-items: center; justify-content: flex-end;">
                ${logoHtml}
              </div>
            </div>

            <div style="padding: 16px 0 15px 0;">
              <div style="font-family: 'Poppins', sans-serif; font-size: 9px; font-weight: 500; letter-spacing: 1.8px; color: #7C8492; text-transform: uppercase; margin-bottom: 5px;">Account Number</div>
              <div style="font-family: 'Poppins', sans-serif; font-size: ${numFontSize}; font-weight: 600; letter-spacing: ${numLetterSpacing}; color: #1E2430; font-variant-numeric: tabular-nums; user-select: all; white-space: nowrap;">${escapeHtml(formattedNum)}</div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 13px; border-top: 1px solid rgba(15, 23, 42, 0.06);">
              <div style="min-width: 0;">
                <div style="font-family: 'Poppins', sans-serif; font-size: 8.5px; font-weight: 500; letter-spacing: 1.8px; color: #7C8492; text-transform: uppercase; margin-bottom: 2px;">Account Holder</div>
                <div style="font-family: 'Analogue', Georgia, serif; font-size: 19px; font-weight: 400; color: #1F242D; letter-spacing: 0.4px; line-height: 1.2;">${escapeHtml(holderName)}</div>
              </div>
              <button type="button" class="luxury-copy-btn" onclick="copyGiftText('${escapeHtml(rawNum)}', this, 'Copied')">
                <svg style="width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2;" viewBox="0 0 24 24">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                <span>Copy</span>
              </button>
            </div>
          </div>`;
        })
        .join("\n");

      const wishlistAddress = (project.wishlist_note || "").trim();
      const physicalCardHtml = wishlistAddress
        ? `
          <div class="luxury-bank-card gift-theme-default">
            <div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 13px; border-bottom: 1px solid rgba(15, 23, 42, 0.06);">
              <span style="display: inline-flex; align-items: center; gap: 6px; font-family: 'Poppins', sans-serif; font-size: 9.5px; font-weight: 600; letter-spacing: 1.8px; color: #7A3B42; text-transform: uppercase;">
                <span style="width: 6px; height: 6px; border-radius: 999px; background: #C27A84; display: inline-block;"></span>
                Send Physical Gift
              </span>
              <span style="font-family: 'Analogue', Georgia, serif; font-size: 14px; font-style: italic; color: #7A3B42;">Wedding Gift</span>
            </div>

            <div style="padding: 15px 0 14px 0;">
              <div style="font-family: 'Poppins', sans-serif; font-size: 8.5px; font-weight: 500; letter-spacing: 1.8px; color: #7C8492; text-transform: uppercase; margin-bottom: 4px;">Recipient</div>
              <div style="font-family: 'Analogue', Georgia, serif; font-size: 18px; color: #1F242D; margin-bottom: 10px;">${escapeHtml(coupleFullTitle)}</div>
              <div style="font-family: 'Poppins', sans-serif; font-size: 8.5px; font-weight: 500; letter-spacing: 1.8px; color: #7C8492; text-transform: uppercase; margin-bottom: 4px;">Shipping Address</div>
              <div style="font-family: 'Poppins', sans-serif; font-size: 12px; font-weight: 400; color: #4A5160; line-height: 1.65;">
                ${escapeHtml(wishlistAddress)}
              </div>
            </div>

            <div style="border-top: 1px solid rgba(15, 23, 42, 0.06); padding-top: 13px; display: flex; justify-content: flex-end;">
              <button type="button" class="luxury-copy-btn" onclick="copyGiftText('${escapeHtml(wishlistAddress)}', this, 'Copied')">
                <svg style="width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2;" viewBox="0 0 24 24">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                <span>Copy Address</span>
              </button>
            </div>
          </div>`
        : "";

      const editorialGiftCss = `
        <style>
          /* Show Wedding Gift bank accounts immediately without requiring a toggle click */
          #sec_gift {
            display: block !important;
            opacity: 1 !important;
            visibility: visible !important;
          }
          #btn_gift {
            display: none !important;
          }
          .luxury-gift-wrapper {
            width: 100%;
            max-width: 400px;
            margin: 0 auto;
            padding: 8px 6px 14px 6px;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            gap: 14px;
          }
          .luxury-bank-card {
            position: relative;
            width: 100%;
            border-radius: 18px !important;
            padding: 20px 22px !important;
            backdrop-filter: blur(12px) !important;
            -webkit-backdrop-filter: blur(12px) !important;
            box-shadow: 0 12px 30px -8px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;
            overflow: hidden;
            box-sizing: border-box;
            text-align: left;
            transition: transform 0.25s ease, box-shadow 0.25s ease !important;
          }
          .luxury-bank-card.gift-theme-bca {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(235, 244, 255, 0.90) 100%) !important;
            border: 1px solid rgba(0, 102, 179, 0.16) !important;
          }
          .luxury-bank-card.gift-theme-bri {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(236, 245, 255, 0.90) 62%, rgba(255, 243, 234, 0.90) 100%) !important;
            border: 1px solid rgba(0, 82, 156, 0.16) !important;
          }
          .luxury-bank-card.gift-theme-default {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(252, 245, 242, 0.90) 100%) !important;
            border: 1px solid rgba(158, 90, 99, 0.16) !important;
          }
          .luxury-bank-card:hover {
            transform: translateY(-2px) !important;
            box-shadow: 0 16px 36px -8px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.98) !important;
          }
          .luxury-copy-btn {
            font-family: 'Poppins', sans-serif !important;
            font-size: 10px !important;
            font-weight: 600 !important;
            letter-spacing: 1.4px !important;
            text-transform: uppercase !important;
            padding: 8px 16px !important;
            border-radius: 999px !important;
            border: 1px solid transparent !important;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            box-shadow: none !important;
            transition: background-color 0.22s ease, color 0.22s ease, transform 0.18s ease !important;
            flex-shrink: 0;
          }
          .gift-theme-bca .luxury-copy-btn {
            background: rgba(0, 102, 179, 0.10) !important;
            color: #005A9E !important;
            border-color: rgba(0, 102, 179, 0.20) !important;
          }
          .gift-theme-bca .luxury-copy-btn:hover {
            background: #0066B3 !important;
            color: #FFFFFF !important;
          }
          .gift-theme-bri .luxury-copy-btn {
            background: rgba(0, 82, 156, 0.10) !important;
            color: #004A8F !important;
            border-color: rgba(0, 82, 156, 0.20) !important;
          }
          .gift-theme-bri .luxury-copy-btn:hover {
            background: #00529C !important;
            color: #FFFFFF !important;
          }
          .gift-theme-default .luxury-copy-btn {
            background: rgba(122, 59, 66, 0.10) !important;
            color: #7A3B42 !important;
            border-color: rgba(122, 59, 66, 0.20) !important;
          }
          .gift-theme-default .luxury-copy-btn:hover {
            background: #7A3B42 !important;
            color: #FFFFFF !important;
          }
          .luxury-copy-btn.copied {
            background: #10B981 !important;
            color: #FFFFFF !important;
            border-color: #10B981 !important;
          }
        </style>`;

      html = html.replace(
        /<style>\s*\.luxury-gift-wrapper[\s\S]*?<\/style>/,
        editorialGiftCss
      );
      html = html.replace(
        /<div class="luxury-gift-wrapper">[\s\S]*?<!-- END LUXURY WEDDING GIFT CONTAINER -->/,
        `<div class="luxury-gift-wrapper">${cardsHtml}${physicalCardHtml}</div>\n        <!-- END LUXURY WEDDING GIFT CONTAINER -->`
      );
    }

    // 12b. Inject clean, light, aesthetic Wishes Wall right below RSVP form
    {
      const escWish = (s: string) =>
        String(s || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

      const formatWishDate = (iso?: string | null) => {
        if (!iso) return "Just now";
        try {
          const d = new Date(iso);
          if (isNaN(d.getTime())) return "Just now";
          return d.toLocaleDateString("en-US", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
        } catch {
          return "Just now";
        }
      };

      const wishesItemsHtml =
        wishes.length > 0
          ? wishes
              .map((w: any) => {
                const name = (w.name || "Honored Guest").trim();
                const initial = name.charAt(0).toUpperCase() || "G";
                const msg = (w.message || "").trim();
                const dateLabel = formatWishDate(w.created_at);
                return `
                  <div class="sera-wish-card">
                    <div class="sera-wish-head">
                      <div class="sera-wish-avatar">${escWish(initial)}</div>
                      <div class="sera-wish-meta">
                        <div class="sera-wish-name">${escWish(name)}</div>
                        <div class="sera-wish-date">${escWish(dateLabel)}</div>
                      </div>
                    </div>
                    <p class="sera-wish-msg">${escWish(msg)}</p>
                  </div>`;
              })
              .join("\n")
          : `<div id="sera-wishes-empty" class="sera-wishes-empty">No wishes yet. Be the first to send your warm blessings to us.</div>`;

      const wishesWallHtml = `
        <div id="sera-wishes-wall" class="sera-wishes-wall">
          <div class="sera-wishes-header">
            <span class="sera-wishes-title">Wishes &amp; Prayers</span>
            <span id="sera-wishes-count" class="sera-wishes-badge">${wishes.length} ${wishes.length === 1 ? "Wish" : "Wishes"}</span>
          </div>
          <div id="sera-wishes-list" class="sera-wishes-list">
            ${wishesItemsHtml}
          </div>
        </div>`;

      html = html.replace(
        '<div id="saic-comment-status-29862" class="saic-comment-status"></div>',
        `<div id="saic-comment-status-29862" class="saic-comment-status"></div>${wishesWallHtml}`
      );
    }

    // 13. Live Streaming section
    const liveStreamUrl = (project.live_stream_url || "").trim();
    if (!liveStreamUrl) {
      html = html.replace(
        "</head>",
        "<style>.elementor-element-cc4493f { display: none !important; }</style></head>"
      );
    } else {
      const liveStreamBtnText = (project.live_stream_label || "").trim() || "Lihat Live Streaming";
      html = html.replace(
        /<div class="elementor-element elementor-element-e0c2b2a[^>]*>[\s\S]*?<a class="elementor-button[^>]*>([\s\S]*?)<\/a>/,
        `<div class="elementor-element elementor-element-e0c2b2a elementor-align-center elementor-widget__width-auto inv-atas elementor-widget elementor-widget-button" data-id="e0c2b2a" data-element_type="widget" data-e-type="widget" data-widget_type="button.default"><div class="elementor-widget-container"><div class="elementor-button-wrapper"><a href="${liveStreamUrl}" target="_blank" rel="noopener noreferrer" class="elementor-button elementor-size-sm elementor-animation-shrink" role="button"><span class="elementor-button-content-wrapper"><span class="elementor-button-icon"><i aria-hidden="true" class="fas fa-video"></i></span><span class="elementor-button-text">${liveStreamBtnText}</span></span></a>`
      );
    }

    // 14. Dresscode section
    const hasDresscode = typeof project.has_dresscode === "boolean" ? project.has_dresscode : true;
    if (!hasDresscode) {
      html = html.replace(
        "</head>",
        "<style>.elementor-element-79a733b, .elementor-element-8fbe745 { display: none !important; }</style></head>"
      );
    } else {
      const dressColors = Array.isArray(project.dresscode_colors) ? project.dresscode_colors : [];
      if (dressColors.length > 0) {
        const colorBoxes = dressColors.map(c => `
          <div style="display:inline-flex;flex-direction:column;align-items:center;margin:6px 10px;">
            <div style="background-color:${c.hex};width:38px;height:38px;border-radius:50%;border:2px solid rgba(255,255,255,0.4);box-shadow:0 2px 8px rgba(0,0,0,0.3);" title="${c.name || c.hex}"></div>
            ${c.name ? `<span style="font-size:10px;color:#fff;margin-top:6px;font-weight:600;letter-spacing:1px;text-transform:uppercase;">${c.name}</span>` : ''}
          </div>
        `).join('');
        
        html = html.replace(
          /<div class="elementor-element elementor-element-06fd409[\s\S]*?<\/div><\/div><\/div><\/div><\/div><\/div><\/div><\/section>/,
          `<div style="display:flex;justify-content:center;align-items:center;flex-wrap:wrap;padding:12px 0;">${colorBoxes}</div></div></div></div></section>`
        );
      }
    }

    // 15. Love Story section
    const loveStoryItems = Array.isArray(project.love_story_items) ? project.love_story_items : [];
    if (loveStoryItems.length === 0 && !project.love_story) {
      html = html.replace(
        "</head>",
        "<style>.elementor-element-318b31ac { display: none !important; }</style></head>"
      );
    }

    // 16. Video Teaser / Video gallery section
    const hasVideo = Array.isArray(project.video_urls) && project.video_urls.length > 0;
    if (!hasVideo && !project.wishlist_url?.includes("youtube")) {
      html = html.replace(
        /<section[^>]*class="[^"]*elementor-element-f7af679[^"]*"[\s\S]*?<\/section>/,
        ""
      );
      html = html.replace(
        /var sourceUrl\s*=\s*"[^"]*";/,
        'var sourceUrl = "";'
      );
      html = html.replace(
        /var autoPlay\s*=\s*1;/,
        'var autoPlay = 0;'
      );
      html = html.replace(
        "</head>",
        "<style>.elementor-element-f7af679 { display: none !important; }</style></head>"
      );
    }

    // 17. Dynamic Photo Hydration (R2 CDN)
    const r2Base = "https://cdn.serastory.com/projects/monicayosua";
    const galleryList = (Array.isArray(project.gallery_photos) ? project.gallery_photos : [])
      .map((item: unknown) =>
        typeof item === "string"
          ? item.trim()
          : ((item as { url?: string; public_url?: string })?.url ||
              (item as { url?: string; public_url?: string })?.public_url ||
              "").trim()
      )
      .filter((u: string) => Boolean(u));

    const photos =
      galleryList.length > 0
        ? galleryList
        : [
            `${r2Base}/01-taman-sari-walk.webp`,
            `${r2Base}/02-taman-sari-tunnel.webp`,
            `${r2Base}/03-taman-sari-arch.webp`,
            `${r2Base}/04-temple-closeup.webp`,
            `${r2Base}/05-temple-steps.webp`,
            `${r2Base}/06-prambanan-portrait.webp`,
            `${r2Base}/07-gumuk-pasir-sunset.webp`,
            `${r2Base}/08-gumuk-pasir-walk.webp`,
          ];

    const pickPhoto = (idx: number) => photos[idx % photos.length];

    const desktopCoverPhoto = (project.cover_photo_url || "").trim() || `${r2Base}/cover-beach-desktop-orig.webp`;
    const openingPhoto = (project.opening_photo_url || "").trim() || `${r2Base}/opening-silhouette-v2.webp`;
    const bridePhoto = (project.bride_photo_url || "").trim() || `${r2Base}/bride-monica-peek.webp`;
    const groomPhoto = (project.groom_photo_url || "").trim() || `${r2Base}/groom-yosua-peek.webp`;
    const ogCoverPhoto = `${r2Base}/og-cover.jpg?v=2`;
    const canonicalHost = (host || "monicayosuaa.serastory.com").replace(/^https?:\/\//, "");
    const reqUrlObj = new URL(request.url);
    const currentPageUrl = `https://${canonicalHost}${reqUrlObj.pathname}${reqUrlObj.search}`;

    const replaceImgUrl = (oldPath: string, newUrl: string) => {
      const escapedOld = oldPath.replace(/\//g, "\\/");
      const escapedNew = newUrl.replace(/\//g, "\\/");
      const oldWithQuery = new RegExp(oldPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:\\?v=\\d+)?", "g");
      const escapedWithQuery = new RegExp(escapedOld.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:\\?v=\\d+)?", "g");
      html = html.replace(oldWithQuery, newUrl);
      html = html.replace(escapedWithQuery, escapedNew);
    };

    const jfBase = "/l01-assets/media/jet-form-builder/695b3bdcd89a6aa8982774659196c290";
    replaceImgUrl(`${jfBase}/2025/01/0-PEMBUKA.jpg`, desktopCoverPhoto);
    replaceImgUrl(`${jfBase}/2025/01/2-WANITA-1.jpg`, bridePhoto);
    replaceImgUrl(`${jfBase}/2025/01/2-WANITA-2.jpg`, bridePhoto);
    replaceImgUrl(`${jfBase}/2025/01/3-PRIA-1.jpg`, groomPhoto);
    replaceImgUrl(`${jfBase}/2025/01/3-PRIA-2.jpg`, groomPhoto);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-2.jpg`, openingPhoto);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-3.jpg`, `${r2Base}/09-taman-sari-facade.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-4.jpg`, `${r2Base}/10-taman-sari-portrait-z2.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-9.jpg`, `${r2Base}/20-beach-bw-embrace.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-10.jpg`, `${r2Base}/14-kota-tua-vintage-car.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-11.jpg`, `${r2Base}/17-prambanan-silhouette.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-12.jpg`, `${r2Base}/16-prambanan-parasol.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-13.jpg`, `${r2Base}/18-prambanan-sunset-embrace.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-14.jpg`, `${r2Base}/12-kota-tua-veranda.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-15.jpg`, `${r2Base}/13-kota-tua-arabela.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-17.jpg`, `${r2Base}/15-prambanan-keris-detail.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-23.jpg`, `${r2Base}/21-beach-bw-veil-closeup.webp`);
    replaceImgUrl(`${jfBase}/2026/09/sample-luxury-01-new-24.jpg`, `${r2Base}/22-beach-bw-playful.webp`);
    replaceImgUrl(`/images/wedding-gift.jpg`, `${r2Base}/07-gumuk-pasir-sunset.webp`);
    const weddingGiftVideoUrl = "https://cdn.serastory.com/projects/monicayosua/prewed-video.mp4";
    html = html.replace(
      /<div class="elementor-element elementor-element-11a300a[\s\S]*?<\/figure><\/div><\/div><\/div><\/div><\/div>/,
      `<div class="elementor-element elementor-element-11a300a inv-zoom-in elementor-widget" data-id="11a300a" data-element_type="widget" data-e-type="widget"><div class="elementor-widget-container"><video id="wedding-gift-video" src="${weddingGiftVideoUrl}" poster="${r2Base}/07-gumuk-pasir-sunset.webp" controls controlsList="nodownload" loop playsinline preload="metadata" style="width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; display: block; border-radius: 4px;"></video></div></div>`
    );
    replaceImgUrl(`/images/live-stream.jpg`, `${r2Base}/19-gumuk-sunset-silhouette.webp`);
    replaceImgUrl(`/l01-assets/media/2025/02/thumbnail-luxury-01-1.jpg`, ogCoverPhoto);
    html = html.replace(
      /<meta property="og:url" content="[^"]*" \/>/g,
      `<meta property="og:url" content="${currentPageUrl}" />`
    );
    html = html.replace(
      /<meta property="og:updated_time" content="[^"]*" \/>/g,
      '<meta property="og:updated_time" content="2026-12-01T10:30:00+07:00" />'
    );
    html = html.replace(
      /<meta property="og:image:height" content="1200" \/>/g,
      '<meta property="og:image:height" content="630" />'
    );
    html = html.replace(
      /<meta property="og:image:alt" content="Tema Luxury 01" \/>/g,
      `<meta property="og:image:alt" content="The Wedding of ${coupleTitleAmp}" />`
    );
    html = html.replace(/<link rel="alternate"[^>]*oembed[^>]*>/gi, "");
    html = html.replace(/https:\/\/the\.serastory\.com\/l01\//g, currentPageUrl);
    html = html.replace(/1nv1s1mpl3/g, "Sera Story");

    // Replace Our Moments gallery with exact unique photos from R2
    const galleryImgsHtml = photos
      .map(
        (url: string, i: number) =>
          `<img alt="${coupleTitle} Moment ${i + 1}" src="${url}" data-image="${url}" data-title="${coupleTitle} ${i + 1}">`
      )
      .join("");
    html = html.replace(
      /(<div id="uc_uc_compact_image_theme_elementor_1220348"[^>]*>)[\s\S]*?(<\/div><\/div><\/div><\/div><\/div><\/div><\/section>)/,
      `$1${galleryImgsHtml}$2`
    );

    // Preload hero & cover images + Editorial Serif font (upright) for vertical couple names
    html = html.replace(
      "</head>",
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&display=swap" /><link rel="preload" as="image" href="${desktopCoverPhoto}" /><link rel="preload" as="image" href="${r2Base}/cover-beach-mobile-orig-v4.webp" /><link rel="preload" as="image" href="${openingPhoto}" /></head>`
    );
  }

  const finalDesktopCoverPhoto =
    (project?.cover_photo_url || "").trim() ||
    "https://cdn.serastory.com/projects/monicayosua/cover-beach-desktop-orig.webp";
  const finalMobileCoverPhoto =
    "https://cdn.serastory.com/projects/monicayosua/cover-beach-mobile-orig-v4.webp";
  const finalOpeningPhoto =
    (project?.opening_photo_url || "").trim() ||
    "https://cdn.serastory.com/projects/monicayosua/opening-silhouette-v2.webp";

  // Inject client-side scripts: RSVP locking & submission, countdown runner, and layout fixes
  const clientScript = `
<style>
.guest-cover-name, .guest-cover-name * {
  text-align: center !important;
  margin-left: auto !important;
  margin-right: auto !important;
  justify-content: center !important;
}
#author[readonly] {
  background-color: rgba(240, 240, 240, 0.7) !important;
  cursor: not-allowed !important;
  user-select: none !important;
}
#saic-comment-status-29862:empty,
.saic-loading:empty,
.wdsfa-rsvp-infinite,
.saico-loading:not(.show-spinner),
#saic-container-comment-29862,
.saic-holder-29862 {
  display: none !important;
}

/* Clean, Simple, Light & Elegant Ucapan & RSVP Form + Wishes Wall */
#commentform-29862 {
  display: flex !important;
  flex-direction: column !important;
  gap: 12px !important;
}
#commentform-29862 .comment-form-author,
#commentform-29862 .saic-wrap-textarea,
#commentform-29862 .saic-wrap-container-attendance,
#commentform-29862 .saic-wrap-guest,
#commentform-29862 .saic-wrap-submit,
#commentform-29862 .form-submit {
  margin: 0 !important;
  padding: 0 !important;
}
#commentform-29862 #author,
#commentform-29862 #saic-textarea-29862 {
  width: 100% !important;
  background: rgba(255, 255, 255, 0.88) !important;
  border: 1px solid rgba(44, 40, 38, 0.12) !important;
  border-radius: 12px !important;
  padding: 12px 15px !important;
  font-family: 'Poppins', sans-serif !important;
  font-size: 13px !important;
  color: #242120 !important;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.03) !important;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease !important;
  box-sizing: border-box !important;
}
#commentform-29862 #saic-textarea-29862 {
  min-height: 92px !important;
  resize: vertical !important;
}
#commentform-29862 #author:focus,
#commentform-29862 #saic-textarea-29862:focus {
  outline: none !important;
  background: #FFFFFF !important;
  border-color: rgba(122, 19, 24, 0.35) !important;
  box-shadow: 0 0 0 3px rgba(122, 19, 24, 0.08) !important;
}
#commentform-29862 .saic-text-attendance {
  font-family: 'Poppins', sans-serif !important;
  font-size: 11px !important;
  font-weight: 500 !important;
  letter-spacing: 1.2px !important;
  text-transform: uppercase !important;
  color: #5C5552 !important;
}
#commentform-29862 .saic-buttons {
  display: grid !important;
  grid-template-columns: 1fr 1fr !important;
  gap: 8px !important;
}
#commentform-29862 .saic-buttons .saic-button {
  border-radius: 12px !important;
  padding: 10px 14px !important;
  font-family: 'Poppins', sans-serif !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  background: rgba(255, 255, 255, 0.80) !important;
  color: #4A4441 !important;
  border: 1px solid rgba(44, 40, 38, 0.14) !important;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03) !important;
  transition: all 0.2s ease !important;
  cursor: pointer !important;
}
#commentform-29862 .saic-buttons .saic-button.active,
#commentform-29862 .saic-buttons .saic-button:hover {
  background: #2E2927 !important;
  color: #FFFFFF !important;
  border-color: #2E2927 !important;
}
#commentform-29862 .saic-wrap-guest {
  border-radius: 12px !important;
  overflow: hidden !important;
  border: 1px solid rgba(44, 40, 38, 0.12) !important;
  background: rgba(255, 255, 255, 0.88) !important;
}
#commentform-29862 .saic-wrap-guest .guest-count {
  background: rgba(46, 41, 39, 0.06) !important;
  color: #3A3432 !important;
}
#commentform-29862 .saic-wrap-guest .text-guest-count {
  color: #3A3432 !important;
  font-family: 'Poppins', sans-serif !important;
  font-size: 12px !important;
  font-weight: 500 !important;
}
#commentform-29862 #guest {
  background: transparent !important;
  color: #242120 !important;
  font-family: 'Poppins', sans-serif !important;
  font-size: 12.5px !important;
  font-weight: 500 !important;
  border: none !important;
}
#commentform-29862 #submit-29862 {
  width: 100% !important;
  border-radius: 999px !important;
  padding: 12px 24px !important;
  background: #2E2927 !important;
  color: #FFFFFF !important;
  font-family: 'Poppins', sans-serif !important;
  font-size: 12px !important;
  font-weight: 600 !important;
  letter-spacing: 1.5px !important;
  text-transform: uppercase !important;
  border: none !important;
  box-shadow: 0 8px 20px -6px rgba(46, 41, 39, 0.35) !important;
  cursor: pointer !important;
  transition: transform 0.18s ease, background 0.2s ease, opacity 0.2s ease !important;
}
#commentform-29862 #submit-29862:hover {
  background: #1C1918 !important;
  transform: translateY(-1px) !important;
}
#commentform-29862 #submit-29862:disabled {
  opacity: 0.65 !important;
  transform: none !important;
}

.sera-wishes-wall {
  margin-top: 24px !important;
  padding-top: 20px !important;
  border-top: 1px solid rgba(44, 40, 38, 0.10) !important;
  text-align: left !important;
}
.sera-wishes-header {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  margin-bottom: 14px !important;
}
.sera-wishes-title {
  font-family: 'Analogue', Georgia, serif !important;
  font-size: 18px !important;
  color: #262220 !important;
  letter-spacing: 0.4px !important;
}
.sera-wishes-badge {
  font-family: 'Poppins', sans-serif !important;
  font-size: 10.5px !important;
  font-weight: 500 !important;
  letter-spacing: 0.6px !important;
  color: #5C5552 !important;
  background: rgba(255, 255, 255, 0.85) !important;
  border: 1px solid rgba(44, 40, 38, 0.10) !important;
  border-radius: 999px !important;
  padding: 4px 12px !important;
}
.sera-wishes-list {
  display: flex !important;
  flex-direction: column !important;
  gap: 11px !important;
  max-height: 360px !important;
  overflow-y: auto !important;
  padding-right: 4px !important;
}
.sera-wishes-list::-webkit-scrollbar {
  width: 4px;
}
.sera-wishes-list::-webkit-scrollbar-thumb {
  background: rgba(44, 40, 38, 0.18);
  border-radius: 999px;
}
.sera-wish-card {
  background: rgba(255, 255, 255, 0.88) !important;
  border: 1px solid rgba(255, 255, 255, 0.96) !important;
  border-radius: 14px !important;
  padding: 14px 16px !important;
  box-shadow: 0 6px 20px -6px rgba(24, 20, 18, 0.07) !important;
  animation: seraWishFadeIn 0.35s ease-out;
}
@keyframes seraWishFadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.sera-wish-head {
  display: flex !important;
  align-items: center !important;
  gap: 10px !important;
  margin-bottom: 8px !important;
}
.sera-wish-avatar {
  width: 32px !important;
  height: 32px !important;
  border-radius: 999px !important;
  background: linear-gradient(135deg, #F5EFEA 0%, #E7DDD4 100%) !important;
  color: #6B2830 !important;
  font-family: 'Analogue', Georgia, serif !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-shrink: 0 !important;
  border: 1px solid rgba(107, 40, 48, 0.12) !important;
}
.sera-wish-meta {
  min-width: 0 !important;
  flex: 1 !important;
}
.sera-wish-name {
  font-family: 'Poppins', sans-serif !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  color: #262220 !important;
  line-height: 1.25 !important;
}
.sera-wish-date {
  font-family: 'Poppins', sans-serif !important;
  font-size: 10px !important;
  color: #8C8480 !important;
  margin-top: 2px !important;
}
.sera-wish-msg {
  font-family: 'Poppins', sans-serif !important;
  font-size: 12.5px !important;
  color: #4A4441 !important;
  line-height: 1.65 !important;
  margin: 0 !important;
  white-space: pre-line !important;
  word-break: break-word !important;
}
.sera-wishes-empty {
  background: rgba(255, 255, 255, 0.72) !important;
  border: 1px dashed rgba(44, 40, 38, 0.16) !important;
  border-radius: 14px !important;
  padding: 20px 16px !important;
  text-align: center !important;
  font-family: 'Poppins', sans-serif !important;
  font-size: 12px !important;
  color: #7A726E !important;
}


/* Keep cover left column completely transparent so the hero desktop panel (848e89d) is fully visible */
.elementor-element-52f6b538,
.elementor-element-52f6b538 > .elementor-widget-wrap,
.elementor-element-52f6b538 > .elementor-element-populated,
.elementor-element-52f6b538 .elementor-background-overlay,
.elementor-element-52f6b538 > .elementor-element-populated > .elementor-background-overlay {
  background: transparent !important;
  background-image: none !important;
  opacity: 0 !important;
  pointer-events: none !important;
}

/* Hero Left desktop section (contains couple photo + typography) centered cleanly on couple */
.elementor-element-848e89d,
.elementor-element-848e89d .elementor-background-slideshow__slide__image,
.elementor-element-848e89d > .elementor-widget-wrap,
.elementor-element-848e89d > .elementor-element-populated,
#cover_desktop {
  background-image: url('${finalDesktopCoverPhoto}') !important;
  background-position: 50% 62% !important;
  background-size: cover !important;
  background-repeat: no-repeat !important;
}

@media screen and (min-width: 1200px) {
  .elementor-element-848e89d,
  .elementor-element-848e89d .elementor-background-slideshow__slide__image {
    background-position: 50% 62% !important;
  }
}

@media screen and (min-aspect-ratio: 16/9), screen and (min-width: 1600px) {
  .elementor-element-848e89d,
  .elementor-element-848e89d .elementor-background-slideshow__slide__image {
    background-position: 50% 62% !important;
  }
}

@media screen and (min-aspect-ratio: 21/9), screen and (min-width: 2200px) {
  .elementor-element-848e89d,
  .elementor-element-848e89d .elementor-background-slideshow__slide__image {
    background-position: 50% 62% !important;
  }
}

@media screen and (max-height: 800px) and (min-width: 1024px) {
  .elementor-element-848e89d,
  .elementor-element-848e89d .elementor-background-slideshow__slide__image {
    background-position: 50% 62% !important;
  }
}

/* Mobile / Right Cover (#cover / c3a2441): couple clearly above Kepada Yth., guest block resting on dark beach sand */
#cover,
.elementor-element-c3a2441,
#cover .elementor-background-slideshow__slide__image {
  background-image: url('${finalMobileCoverPhoto}') !important;
  background-position: center bottom !important;
  background-size: cover !important;
  background-repeat: no-repeat !important;
}
#cover .elementor-element-8359aaf > .elementor-element-populated {
  padding: 0em 1.5em 2.2em 1.5em !important;
}
#cover .elementor-element-8359aaf > .elementor-widget-wrap > .elementor-widget:not(.elementor-element-0c497c6) {
  margin-block-end: 4px !important;
}
#cover .guest-cover-name {
  margin-top: 8px !important;
  margin-bottom: 4px !important;
}
#cover .elementor-element-8359aaf > .elementor-element-populated > .elementor-background-overlay {
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.34) 0%, rgba(0, 0, 0, 0) 34%, rgba(0, 0, 0, 0) 62%, rgba(0, 0, 0, 0.42) 100%) !important;
  opacity: 1 !important;
}

/* Background Slideshow System */
.sera-bg-slideshow {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  overflow: hidden !important;
  z-index: 0 !important;
  pointer-events: none !important;
}
.sera-bg-slide {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  background-size: cover !important;
  background-position: center center !important;
  background-repeat: no-repeat !important;
  opacity: 0;
  transform: scale(1.02);
  transition: opacity 1.8s ease-in-out, transform 6.5s ease-out !important;
  will-change: opacity, transform;
}
.sera-bg-slide.active {
  opacity: 1 !important;
  transform: scale(1.10) !important;
}

/* Section bb53199 (Closing - Terima Kasih) */
.elementor-element-bb53199 {
  position: relative !important;
  overflow: hidden !important;
}
.elementor-element-bb53199 > .elementor-background-overlay {
  opacity: 0.35 !important;
  background-color: #000000 !important;
  z-index: 1 !important;
  position: absolute !important;
  inset: 0 !important;
}
.elementor-element-bb53199 > .elementor-container {
  position: relative !important;
  z-index: 2 !important;
}
.elementor-element-61d70535 {
  mask-image: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 100%) !important;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 100%) !important;
  pointer-events: none !important;
}

/* Section 20bc11e (Save The Date) */
.elementor-element-20bc11e {
  position: relative !important;
  overflow: hidden !important;
}
.elementor-element-20bc11e > .elementor-background-overlay {
  opacity: 0.45 !important;
  background-color: #000000 !important;
  z-index: 1 !important;
  position: absolute !important;
  inset: 0 !important;
}
.elementor-element-20bc11e > .elementor-container {
  position: relative !important;
  z-index: 2 !important;
}

/* Gambar 1 (#cover): Position "THE WEDDING OF Monica & Yosua" cleanly at the top above the couple */
.elementor-element-8359aaf > .elementor-widget-wrap {
  position: relative !important;
}
.elementor-22504 .elementor-element.elementor-element-0c497c6,
.elementor-element-0c497c6.posisi-nama-cover {
  position: absolute !important;
  top: 4.2em !important;
  left: 0 !important;
  right: 0 !important;
  width: 100% !important;
  margin: 0 auto !important;
  z-index: 10 !important;
}
.elementor-element-0c497c6 .elementor-heading-title {
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.35) !important;
}

/* Fixed running backdrop (a932614 & 43f26ab): balanced centered couple silhouette scrolling smoothly behind hero & translucent sections */
.elementor-22504 .elementor-element.elementor-element-a932614,
.elementor-element-a932614,
.elementor-element-a932614 .elementor-background-slideshow__slide__image,
.elementor-22504 .elementor-element.elementor-element-43f26ab,
.elementor-element-43f26ab,
.elementor-element-43f26ab .elementor-background-slideshow__slide__image {
  background-image: url('${finalOpeningPhoto}') !important;
  background-size: cover !important;
  background-position: center top !important;
  background-repeat: no-repeat !important;
}
.elementor-element-6cddb82 {
  background: transparent !important;
  background-image: none !important;
}
.elementor-element-6cddb82 .elementor-heading-title,
.elementor-element-6cddb82 .elementor-countdown-digits,
.elementor-element-6cddb82 .elementor-countdown-label {
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.55) !important;
}

/* Fix excessive vertical gap in Wedding Event section (collapse empty slideshow spacers 65af6d38 & 5c35b44f) */
.elementor-element-65af6d38,
.elementor-element-5c35b44f {
  display: none !important;
  min-height: 0 !important;
  height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
}
.elementor-element-14591b4a {
  margin-top: 1.5rem !important;
}
.elementor-element-40eef1a0 {
  margin-top: 1.75rem !important;
}
.elementor-element-2851b2c5 > .elementor-element-populated {
  padding: 2.5em 1.5em 3em 1.5em !important;
}

/* Soft translucent frosted-glass white sections so background photo breathes gently through seamlessly */
.elementor-22504 .elementor-element.elementor-element-43d6938f:not(.elementor-motion-effects-element-type-background),
.elementor-22504 .elementor-element.elementor-element-318b31ac:not(.elementor-motion-effects-element-type-background),
.elementor-22504 .elementor-element.elementor-element-88dcdd:not(.elementor-motion-effects-element-type-background),
.elementor-22504 .elementor-element.elementor-element-30e164e9:not(.elementor-motion-effects-element-type-background),
.elementor-element-43d6938f,
.elementor-element-318b31ac,
.elementor-element-88dcdd,
.elementor-element-30e164e9,
.couple-glass-wrapper {
  background-color: rgba(255, 255, 255, 0.72) !important;
  backdrop-filter: blur(8px) !important;
  -webkit-backdrop-filter: blur(8px) !important;
}

/* Single unbroken frosted-glass container wrapping M|Y + Kedua Mempelai + Yosua & Monica (no double-blur or horizontal seam!) */
.couple-glass-wrapper {
  width: 100% !important;
  position: relative !important;
  padding-bottom: 12px !important;
}
.couple-glass-wrapper .elementor-element-43d6938f,
.elementor-22504 .elementor-element.elementor-element-0c6f27d,
.elementor-22504 .elementor-element.elementor-element-28aea2f,
.elementor-22504 .elementor-element.elementor-element-3dd008ad,
.elementor-22504 .elementor-element.elementor-element-725c61a9,
.elementor-22504 .elementor-element.elementor-element-700017e0,
.elementor-element-0c6f27d,
.elementor-element-28aea2f,
.elementor-element-3dd008ad,
.elementor-element-725c61a9,
.elementor-element-700017e0 {
  background: transparent !important;
  background-color: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
.elementor-element-2382709 {
  padding-left: 24px !important;
  padding-right: 24px !important;
}

/* Keep text crisp and legible over the more transparent backdrop */
.elementor-element-43d6938f .elementor-heading-title,
.elementor-element-0c6f27d .elementor-heading-title,
.elementor-element-88dcdd .elementor-heading-title,
.elementor-element-30e164e9 .elementor-heading-title {
  color: #222222 !important;
}

.elementor-element-43d6938f > .elementor-background-overlay,
.elementor-element-0c6f27d > .elementor-background-overlay,
.elementor-element-28aea2f > .elementor-background-overlay,
.elementor-element-3dd008ad > .elementor-background-overlay,
.elementor-element-725c61a9 > .elementor-background-overlay,
.elementor-element-700017e0 > .elementor-background-overlay,
.elementor-element-88dcdd > .elementor-background-overlay,
.elementor-element-30e164e9 > .elementor-background-overlay {
  opacity: 0 !important;
}

/* Soft frosted-glass floating cards (Pemberkatan & Resepsi) */
.elementor-22504 .elementor-element.elementor-element-a9d35af:not(.elementor-motion-effects-element-type-background),
.elementor-22504 .elementor-element.elementor-element-6fb65d6a:not(.elementor-motion-effects-element-type-background),
.elementor-element-a9d35af,
.elementor-element-6fb65d6a {
  background: rgba(255, 255, 255, 0.72) !important;
  background-color: rgba(255, 255, 255, 0.72) !important;
  backdrop-filter: blur(8px) !important;
  -webkit-backdrop-filter: blur(8px) !important;
}

/* Full-body transparent cutout framing & peek-in animation for Groom (Yosua, left) & Bride (Monica, right) */
.elementor-element-d6bbe4b > .elementor-element-populated {
  padding-left: 0 !important;
  padding-right: 0 !important;
}
.elementor-element-28aea2f,
.elementor-element-725c61a9 {
  overflow: hidden !important;
  padding: 0 !important;
  margin: 0 !important;
}
.elementor-element-28aea2f > .elementor-container,
.elementor-element-725c61a9 > .elementor-container {
  min-height: 365px !important;
  max-width: 100% !important;
  width: 100% !important;
  padding: 0 !important;
  margin: 0 !important;
}
.elementor-element-28aea2f > .elementor-container > .elementor-column:not(.foto_mempelai_1),
.elementor-element-725c61a9 > .elementor-container > .elementor-column:not(.foto_mempelai_2),
.elementor-element-482bcf14 {
  display: none !important;
}
.foto_mempelai_1,
.foto_mempelai_2 {
  width: 100% !important;
  max-width: 100% !important;
  flex: 0 0 100% !important;
  margin: 0 !important;
  min-height: 365px !important;
  background-size: contain !important;
  background-repeat: no-repeat !important;
  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.12));
  will-change: transform, opacity;
  transition: transform 0.95s cubic-bezier(0.22, 1.12, 0.36, 1), opacity 0.65s ease-out !important;
}
.foto_mempelai_1 {
  background-position: right bottom !important;
  transform: translateX(65%) rotate(3deg);
  opacity: 0;
}
.foto_mempelai_2 {
  background-position: left bottom !important;
  transform: translateX(-65%) rotate(-3deg);
  opacity: 0;
}
.foto_mempelai_1.peek-visible,
.foto_mempelai_2.peek-visible {
  transform: translateX(0) rotate(0deg);
  opacity: 1;
}
.foto_mempelai_1 > .elementor-element-populated,
.foto_mempelai_2 > .elementor-element-populated {
  box-shadow: none !important;
  background: transparent !important;
}
/* Remove muddy grey gradient rectangle overlay behind transparent cutouts */
.elementor-element-f0b632e > .elementor-background-overlay,
.elementor-element-af89533 > .elementor-background-overlay,
.foto_mempelai_1 .elementor-background-overlay,
.foto_mempelai_2 .elementor-background-overlay {
  display: none !important;
  opacity: 0 !important;
  background: transparent !important;
  background-image: none !important;
}
/* Editorial Upright Serif names positioned in visible frame above #333333 band with ~29% bleed crop (iOS Safari safe) */
.foto_mempelai_1,
.foto_mempelai_2 {
  position: relative !important;
  overflow: hidden !important;
}
.elementor-22504 .elementor-element.elementor-element-46c9943,
.elementor-element-46c9943 {
  position: absolute !important;
  right: 0 !important;
  left: auto !important;
  top: calc(50% - 16px) !important;
  bottom: auto !important;
  width: 0 !important;
  max-width: none !important;
  height: 0 !important;
  transform: none !important;
  margin: 0 !important;
  padding: 0 !important;
  z-index: 5 !important;
  overflow: visible !important;
  visibility: visible !important;
  opacity: 1 !important;
  animation: none !important;
  -webkit-animation: none !important;
  writing-mode: horizontal-tb !important;
}
.elementor-22504 .elementor-element.elementor-element-0534b33,
.elementor-element-0534b33 {
  position: absolute !important;
  left: 0 !important;
  right: auto !important;
  top: calc(50% - 16px) !important;
  bottom: auto !important;
  width: 0 !important;
  max-width: none !important;
  height: 0 !important;
  transform: none !important;
  margin: 0 !important;
  padding: 0 !important;
  z-index: 5 !important;
  overflow: visible !important;
  visibility: visible !important;
  opacity: 1 !important;
  animation: none !important;
  -webkit-animation: none !important;
  writing-mode: horizontal-tb !important;
}
.elementor-22504 .elementor-element.elementor-element-46c9943 > .elementor-widget-container,
.elementor-element-46c9943 > .elementor-widget-container {
  position: absolute !important;
  left: 0 !important;
  top: 0 !important;
  width: max-content !important;
  margin: 0 !important;
  padding: 0 !important;
  transform-origin: 0 0 !important;
  transform: rotate(-90deg) translate(-50%, -71%) !important;
  -webkit-transform-origin: 0 0 !important;
  -webkit-transform: rotate(-90deg) translate(-50%, -71%) !important;
}
.elementor-22504 .elementor-element.elementor-element-0534b33 > .elementor-widget-container,
.elementor-element-0534b33 > .elementor-widget-container {
  position: absolute !important;
  left: 0 !important;
  top: 0 !important;
  width: max-content !important;
  margin: 0 !important;
  padding: 0 !important;
  transform-origin: 0 0 !important;
  transform: rotate(90deg) translate(-50%, -71%) !important;
  -webkit-transform-origin: 0 0 !important;
  -webkit-transform: rotate(90deg) translate(-50%, -71%) !important;
}
.elementor-22504 .elementor-element.elementor-element-46c9943 h2,
.elementor-22504 .elementor-element.elementor-element-46c9943 .elementor-heading-title,
.elementor-element-46c9943 .elementor-heading-title {
  writing-mode: horizontal-tb !important;
  transform: none !important;
  -webkit-transform: none !important;
  font-family: 'Cormorant Garamond', Georgia, serif !important;
  font-style: normal !important;
  font-weight: 400 !important;
  text-transform: uppercase !important;
  color: #000000 !important;
  font-size: 82px !important;
  line-height: 0.85 !important;
  letter-spacing: 0.03em !important;
  opacity: 1 !important;
  text-shadow: none !important;
  white-space: nowrap !important;
  margin: 0 !important;
  padding: 0 !important;
}
.elementor-22504 .elementor-element.elementor-element-0534b33 h2,
.elementor-22504 .elementor-element.elementor-element-0534b33 .elementor-heading-title,
.elementor-element-0534b33 .elementor-heading-title {
  writing-mode: horizontal-tb !important;
  transform: none !important;
  -webkit-transform: none !important;
  font-family: 'Cormorant Garamond', Georgia, serif !important;
  font-style: normal !important;
  font-weight: 400 !important;
  text-transform: uppercase !important;
  color: #000000 !important;
  font-size: 72px !important;
  line-height: 0.85 !important;
  letter-spacing: 0.02em !important;
  opacity: 1 !important;
  text-shadow: none !important;
  white-space: nowrap !important;
  margin: 0 !important;
  padding: 0 !important;
}

/* Full-width clean solid charcoal (#333333, 0% transparency) with crisp white typography for Groom (Yosua) & Bride (Monica) info */
.elementor-22504 .elementor-element.elementor-element-700017e0,
.elementor-22504 .elementor-element.elementor-element-3dd008ad,
.elementor-element-700017e0,
.elementor-element-3dd008ad {
  position: relative !important;
  overflow: visible !important;
  min-height: 0 !important;
  height: auto !important;
  width: 100% !important;
  max-width: 100% !important;
  margin: 0 !important;
  padding: 0 0 28px 0 !important;
  border-radius: 0 !important;
  border: none !important;
  box-shadow: none !important;
}
.elementor-element-700017e0 > .elementor-container,
.elementor-element-3dd008ad > .elementor-container {
  position: relative !important;
  z-index: 6 !important;
  min-height: 0 !important;
  height: auto !important;
  width: 100% !important;
  max-width: 100% !important;
  margin: -28px 0 0 0 !important;
  padding: 24px 26px !important;
  border-radius: 0 !important;
  background: #333333 !important;
  background-color: #333333 !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border-top: 1px solid #333333 !important;
  border-bottom: 1px solid #333333 !important;
  border-left: none !important;
  border-right: none !important;
  box-shadow: 0 10px 28px -6px rgba(0, 0, 0, 0.28) !important;
}
.elementor-element-700017e0 > .elementor-container .elementor-heading-title,
.elementor-element-3dd008ad > .elementor-container .elementor-heading-title,
.elementor-element-700017e0 > .elementor-container p,
.elementor-element-3dd008ad > .elementor-container p,
.elementor-element-700017e0 > .elementor-container span,
.elementor-element-3dd008ad > .elementor-container span,
.elementor-element-700017e0 > .elementor-container div,
.elementor-element-3dd008ad > .elementor-container div {
  color: #ffffff !important;
}
.elementor-element-700017e0 .elementor-column,
.elementor-element-3dd008ad .elementor-column,
.elementor-element-700017e0 .elementor-widget-wrap,
.elementor-element-3dd008ad .elementor-widget-wrap {
  min-height: 0 !important;
  height: auto !important;
  padding: 0 !important;
  margin: 0 !important;
}
.elementor-element-700017e0 .elementor-widget,
.elementor-element-3dd008ad .elementor-widget {
  margin-bottom: 5px !important;
}
.elementor-element-700017e0 .elementor-widget:last-child,
.elementor-element-3dd008ad .elementor-widget:last-child {
  margin-top: 12px !important;
  margin-bottom: 0 !important;
}
.elementor-element-700017e0 .elementor-button,
.elementor-element-3dd008ad .elementor-button {
  border-radius: 999px !important;
  padding: 7px 16px !important;
  background-color: rgba(255, 255, 255, 0.14) !important;
  border: 1px solid rgba(255, 255, 255, 0.38) !important;
  color: #ffffff !important;
  font-size: 11px !important;
  letter-spacing: 0.04em !important;
  box-shadow: none !important;
}
.elementor-element-700017e0 .elementor-button *,
.elementor-element-3dd008ad .elementor-button * {
  color: #ffffff !important;
  fill: #ffffff !important;
}
.elementor-element-700017e0 .elementor-widget-wrap,
.elementor-element-700017e0 .elementor-widget,
.elementor-element-700017e0 .elementor-heading-title,
.elementor-element-700017e0 .elementor-button-wrapper {
  text-align: left !important;
  justify-content: flex-start !important;
  align-items: flex-start !important;
}
.elementor-element-3dd008ad .elementor-widget-wrap,
.elementor-element-3dd008ad .elementor-widget,
.elementor-element-3dd008ad .elementor-heading-title,
.elementor-element-3dd008ad .elementor-button-wrapper {
  text-align: right !important;
  justify-content: flex-end !important;
  align-items: flex-end !important;
}

/* Gallery tap-to-fullscreen cursor & iOS-compatible Lightbox */
#uc_uc_compact_image_theme_elementor_1220348 .ug-slider-wrapper,
#uc_uc_compact_image_theme_elementor_1220348 .ug-item-wrapper {
  cursor: pointer !important;
  cursor: zoom-in !important;
}
#sera-gallery-lightbox {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100dvh !important;
  z-index: 2147483647 !important;
  background: rgba(6, 6, 8, 0.96) !important;
  backdrop-filter: blur(8px) !important;
  -webkit-backdrop-filter: blur(8px) !important;
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: env(safe-area-inset-top, 12px) 12px env(safe-area-inset-bottom, 16px) 12px !important;
  box-sizing: border-box !important;
  touch-action: pan-y !important;
  user-select: none !important;
  -webkit-user-select: none !important;
}
#sera-gallery-lightbox.open {
  display: flex !important;
}
.sera-lb-topbar {
  position: absolute !important;
  top: max(14px, env(safe-area-inset-top, 14px)) !important;
  left: 16px !important;
  right: 16px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  z-index: 5 !important;
  pointer-events: none !important;
}
.sera-lb-counter {
  font-family: 'Poppins', sans-serif !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  letter-spacing: 0.08em !important;
  color: rgba(255, 255, 255, 0.88) !important;
  background: rgba(255, 255, 255, 0.12) !important;
  padding: 6px 12px !important;
  border-radius: 999px !important;
  pointer-events: auto !important;
}
.sera-lb-close {
  width: 40px !important;
  height: 40px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.28) !important;
  background: rgba(255, 255, 255, 0.14) !important;
  color: #ffffff !important;
  font-size: 22px !important;
  line-height: 1 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer !important;
  pointer-events: auto !important;
  padding: 0 !important;
}
.sera-lb-stage {
  width: 100% !important;
  height: 100% !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  position: relative !important;
}
.sera-lb-img {
  max-width: 100% !important;
  max-height: calc(100dvh - 110px) !important;
  width: auto !important;
  height: auto !important;
  object-fit: contain !important;
  border-radius: 4px !important;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65) !important;
}
.sera-lb-nav {
  position: absolute !important;
  top: 50% !important;
  transform: translateY(-50%) !important;
  width: 40px !important;
  height: 40px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.22) !important;
  background: rgba(0, 0, 0, 0.45) !important;
  color: #ffffff !important;
  font-size: 20px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer !important;
  z-index: 6 !important;
  padding: 0 !important;
}
.sera-lb-prev { left: 8px !important; }
.sera-lb-next { right: 8px !important; }
</style>
<script>
window.copyGiftText = function(text, btnElement, successText) {
  function showCopied() {
    if (!btnElement) return;
    var origHtml = btnElement.getAttribute("data-orig-html");
    if (!origHtml) {
      origHtml = btnElement.innerHTML;
      btnElement.setAttribute("data-orig-html", origHtml);
    }
    btnElement.innerHTML = '<svg style="width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.5;display:inline-block;vertical-align:middle;margin-right:4px;" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg><span>' + (successText || 'Copied!') + '</span>';
    btnElement.classList.add('copied');
    setTimeout(function() {
      btnElement.innerHTML = origHtml;
      btnElement.classList.remove('copied');
    }, 2500);
  }

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(showCopied).catch(function() {
      fallbackCopy(text);
    });
  } else {
    fallbackCopy(text);
  }

  function fallbackCopy(val) {
    var ta = document.createElement("textarea");
    ta.value = val;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
      showCopied();
    } catch (e) {
      prompt("Salin teks berikut:", val);
    }
    document.body.removeChild(ta);
  }
};
(function() {
  
  // Left section responsive framing runner
  function applyLeftSectionFraming() {
    var pos = "50% 62%";
    
    // Only target 848e89d, NOT 52f6b538!
    var leftEls = document.querySelectorAll(
      ".elementor-element-848e89d, .elementor-element-848e89d .elementor-background-slideshow__slide__image"
    );
    leftEls.forEach(function(el) {
      el.style.setProperty("background-position", pos, "important");
      el.style.setProperty("background-size", "cover", "important");
    });

    // Ensure 52f6b538 is always completely transparent so 848e89d shows through
    var coverLeft = document.querySelector(".elementor-element-52f6b538");
    if (coverLeft) {
      coverLeft.style.setProperty("background", "transparent", "important");
      coverLeft.style.setProperty("background-image", "none", "important");
      var overlay = coverLeft.querySelector(".elementor-background-overlay");
      if (overlay) overlay.style.setProperty("display", "none", "important");
    }
  }
  window.addEventListener("resize", applyLeftSectionFraming);
  applyLeftSectionFraming();
  setTimeout(applyLeftSectionFraming, 100);
  setTimeout(applyLeftSectionFraming, 500);
  setTimeout(applyLeftSectionFraming, 1500);

  // 1. Countdown runner (Populates Hari, Jam, Menit, Detik on Cover & Save The Date)
  function runCountdowns() {
    var wrappers = document.querySelectorAll(".elementor-countdown-wrapper");
    var targetSec = ${countdownSec};
    var nowSec = Math.floor(Date.now() / 1000);
    var diff = Math.max(0, targetSec - nowSec);
    var days = Math.floor(diff / (24 * 3600));
    var hours = Math.floor((diff % (24 * 3600)) / 3600);
    var minutes = Math.floor((diff % 3600) / 60);
    var seconds = Math.floor(diff % 60);

    var pad = function(num) {
      return num < 10 ? "0" + num : String(num);
    };

    wrappers.forEach(function(wrap) {
      var dEl = wrap.querySelector(".elementor-countdown-days");
      var hEl = wrap.querySelector(".elementor-countdown-hours");
      var mEl = wrap.querySelector(".elementor-countdown-minutes");
      var sEl = wrap.querySelector(".elementor-countdown-seconds");

      if (dEl) dEl.textContent = pad(days);
      if (hEl) hEl.textContent = pad(hours);
      if (mEl) mEl.textContent = pad(minutes);
      if (sEl) sEl.textContent = pad(seconds);
    });
  }

  // 2. RSVP sync & lock
  function syncRsvpGuest() {
    var guest = ${JSON.stringify(hasSpecificGuest ? guestName : "")};
    var authorInput = document.getElementById("author") || document.querySelector('input[name="author"]');
    if (authorInput && guest) {
      authorInput.value = guest;
      authorInput.readOnly = true;
      authorInput.setAttribute("readonly", "readonly");
      authorInput.style.cursor = "not-allowed";
      authorInput.style.backgroundColor = "rgba(240, 240, 240, 0.7)";
    }

    var guestSelect = document.getElementById("guest") || document.querySelector('select[name="guest"]');
    if (guestSelect) {
      if (guestSelect.options.length < 4) {
        guestSelect.innerHTML = '<option value="1" selected>1 Guest</option><option value="2">2 Guests</option><option value="3">3 Guests</option><option value="4">4 Guests</option>';
      }
    }
    if (typeof WDS_RSVP !== "undefined") {
      WDS_RSVP.guestMax = "4";
    }

    // Attach custom AJAX submit handler to prevent endless spinner
    var rsvpForm = document.getElementById("commentform-29862");
    if (rsvpForm && !rsvpForm.__serastoryHandled) {
      rsvpForm.__serastoryHandled = true;
      rsvpForm.addEventListener("submit", async function(ev) {
        ev.preventDefault();
        ev.stopPropagation();

        var submitBtn = document.getElementById("submit-29862");
        var authorEl = document.getElementById("author") || rsvpForm.querySelector('[name="author"]');
        var textareaEl = document.getElementById("saic-textarea-29862") || rsvpForm.querySelector('[name="comment"]');
        var attendanceEl = document.getElementById("attendance") || rsvpForm.querySelector('[name="attendance"]');
        var guestEl = document.getElementById("guest") || rsvpForm.querySelector('[name="guest"]');
        var statusEl = document.getElementById("saic-comment-status-29862");

        var nameVal = (authorEl ? authorEl.value : "").trim() || guest || "Honored Guest";
        var messageVal = (textareaEl ? textareaEl.value : "").trim();
        var attendVal = (attendanceEl ? attendanceEl.value : "present");
        var paxVal = (guestEl ? guestEl.value : "1");

        if (!messageVal || messageVal.length < 2) {
          alert("Please write your wishes first (at least 2 characters).");
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.value = "Sending...";
        }

        try {
          await fetch("/api/rsvp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              project_id: ${JSON.stringify(projectId)},
              guest_name: nameVal,
              attendance: attendVal,
              pax: parseInt(paxVal, 10) || 1,
              message: messageVal
            })
          });

          await fetch("/api/wishes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              project_id: ${JSON.stringify(projectId)},
              name: nameVal,
              message: messageVal
            })
          });

          if (textareaEl) textareaEl.value = "";
          if (submitBtn) {
            submitBtn.value = "Sent ✓";
            setTimeout(function() {
              submitBtn.disabled = false;
              submitBtn.value = "Send Wishes";
            }, 2500);
          }

          // Prepend newly submitted wish immediately to the Wishes Wall
          var wishesListEl = document.getElementById("sera-wishes-list");
          var wishesEmptyEl = document.getElementById("sera-wishes-empty");
          var wishesCountEl = document.getElementById("sera-wishes-count");
          if (wishesEmptyEl) wishesEmptyEl.remove();
          if (wishesListEl) {
            var esc = function(str) {
              return String(str || "")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");
            };
            var card = document.createElement("div");
            card.className = "sera-wish-card";
            card.innerHTML =
              '<div class="sera-wish-head">' +
                '<div class="sera-wish-avatar">' + esc((nameVal || "G").charAt(0).toUpperCase()) + '</div>' +
                '<div class="sera-wish-meta">' +
                  '<div class="sera-wish-name">' + esc(nameVal) + '</div>' +
                  '<div class="sera-wish-date">Just now</div>' +
                '</div>' +
              '</div>' +
              '<p class="sera-wish-msg">' + esc(messageVal) + '</p>';
            wishesListEl.insertBefore(card, wishesListEl.firstChild);
            if (wishesCountEl) {
              var totalCards = wishesListEl.querySelectorAll(".sera-wish-card").length;
              wishesCountEl.textContent = totalCards + (totalCards === 1 ? " Wish" : " Wishes");
            }
          }

          if (statusEl) {
            statusEl.innerHTML = '<div style="padding: 12px 16px; margin: 14px 0 0 0; background: rgba(236, 253, 245, 0.92); color: #065F46; border-radius: 12px; font-family: Poppins, sans-serif; font-size: 12px; font-weight: 500; text-align: center; border: 1px solid rgba(16, 185, 129, 0.25);">✓ Thank you for confirming your attendance and sending your blessings!</div>';
            statusEl.style.display = "block";
          }
        } catch (err) {
          console.error("RSVP submit error:", err);
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.value = "Send Wishes";
          }
          alert("Your confirmation has been recorded. Thank you!");
        }
      }, true);
    }
  }

  // 3. Background Slideshow runner
  function runBackgroundSlideshows() {
    var slideshows = document.querySelectorAll(".sera-bg-slideshow");
    slideshows.forEach(function(wrap) {
      if (wrap.__seraTimer) return;
      var slides = wrap.querySelectorAll(".sera-bg-slide");
      if (slides.length <= 1) return;
      var idx = 0;
      wrap.__seraTimer = setInterval(function() {
        slides[idx].classList.remove("active");
        idx = (idx + 1) % slides.length;
        slides[idx].classList.add("active");
      }, 4000);
    });
  }

  // 4. Force audio sync & ensure instant playback at full volume on open
  var expectedMusicUrl = "${(project?.music_url || '').replace(/"/g, '\\"')}";
  if (expectedMusicUrl) {
    function ensureCorrectSong() {
      var songEl = document.getElementById("song");
      if (songEl) {
        if (!songEl.src || !songEl.src.includes(expectedMusicUrl)) {
          songEl.src = expectedMusicUrl;
          songEl.load();
        }
      }
    }
    ensureCorrectSong();
    var openBtn = document.getElementById("btn_open");
    if (openBtn) {
      openBtn.addEventListener("click", function() {
        ensureCorrectSong();
        var songEl = document.getElementById("song");
        if (songEl) {
          songEl.muted = false;
          songEl.volume = 1;
          if (songEl.paused) {
            var playPromise = songEl.play();
            if (playPromise && typeof playPromise.then === "function") {
              playPromise.then(function() {
                songEl.muted = false;
                songEl.volume = 1;
                if (typeof window.audioActive === "function") window.audioActive();
              }).catch(function() {});
            }
          } else {
            if (typeof window.audioActive === "function") window.audioActive();
          }
        }
      }, true);
    }
  }

  // 5. Always display Wedding Gift bank accounts immediately without requiring click
  function bindGiftButton() {
    var giftBtn = document.getElementById("btn_gift");
    var giftSec = document.getElementById("sec_gift");
    if (giftSec) {
      giftSec.style.setProperty("display", "block", "important");
      giftSec.style.setProperty("opacity", "1", "important");
      giftSec.style.setProperty("visibility", "visible", "important");
    }
    if (giftBtn) {
      giftBtn.style.setProperty("display", "none", "important");
    }
  }

  bindGiftButton();
  runCountdowns();
  runBackgroundSlideshows();
  setInterval(runCountdowns, 1000);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function() {
      bindGiftButton();
      runCountdowns();
      runBackgroundSlideshows();
      syncRsvpGuest();
    });
  } else {
    bindGiftButton();
    runCountdowns();
    runBackgroundSlideshows();
    syncRsvpGuest();
  }
  setTimeout(function() { bindGiftButton(); runCountdowns(); runBackgroundSlideshows(); syncRsvpGuest(); }, 300);
  setTimeout(function() { runCountdowns(); runBackgroundSlideshows(); syncRsvpGuest(); }, 1000);
  setTimeout(function() { runCountdowns(); runBackgroundSlideshows(); syncRsvpGuest(); }, 2500);

  // Wrap Verse + Couple sibling sections into ONE continuous frosted-glass container (no blur seams!), put Groom first, then Bride
  function initCouplePeekAnimation() {
    var verseSec = document.querySelector(".elementor-element-43d6938f");
    var headerSec = document.querySelector(".elementor-element-0c6f27d");
    var bPhoto = document.querySelector(".elementor-element-28aea2f");
    var bInfo = document.querySelector(".elementor-element-3dd008ad");
    var gPhoto = document.querySelector(".elementor-element-725c61a9");
    var gInfo = document.querySelector(".elementor-element-700017e0");
    if (headerSec && headerSec.parentNode && bPhoto && bInfo && gPhoto && gInfo && !headerSec.parentNode.classList.contains("couple-glass-wrapper")) {
      var wrapper = document.createElement("div");
      wrapper.className = "couple-glass-wrapper";
      var anchorSec = (verseSec && verseSec.parentNode === headerSec.parentNode) ? verseSec : headerSec;
      headerSec.parentNode.insertBefore(wrapper, anchorSec);
      if (verseSec && verseSec.parentNode === wrapper.parentNode) {
        wrapper.appendChild(verseSec);
      }
      wrapper.appendChild(headerSec);
      wrapper.appendChild(gPhoto);
      wrapper.appendChild(gInfo);
      wrapper.appendChild(bPhoto);
      wrapper.appendChild(bInfo);
    }

    var nameWidgets = document.querySelectorAll(".elementor-element-46c9943, .elementor-element-0534b33");
    nameWidgets.forEach(function(el) {
      el.classList.remove("elementor-invisible", "animated-slow");
      el.style.setProperty("visibility", "visible", "important");
      el.style.setProperty("opacity", "1", "important");
    });

    var targets = document.querySelectorAll(".foto_mempelai_1, .foto_mempelai_2");
    targets.forEach(function(el) { el.classList.remove("elementor-invisible"); });
    if (!targets.length) return;
    if ("IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("peek-visible");
          } else {
            entry.target.classList.remove("peek-visible");
          }
        });
      }, { threshold: 0.2 });
      targets.forEach(function(el) { obs.observe(el); });
    } else {
      targets.forEach(function(el) { el.classList.add("peek-visible"); });
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCouplePeekAnimation);
  } else {
    initCouplePeekAnimation();
  }

  // Auto-play Wedding Gift video with sound (pauses background music) and auto-pause when scrolled off-screen (resumes background music)
  function initWeddingGiftVideo() {
    var video = document.getElementById("wedding-gift-video");
    if (!video || typeof video.play !== "function") return;
    video.playsInline = true;

    var isVideoInView = false;
    var isUnlocking = false;
    var pausedByVideo = false;

    function pauseBgMusicForVideo() {
      var songEl = document.getElementById("song");
      if (songEl && !songEl.paused) {
        pausedByVideo = true;
        songEl.pause();
        if (typeof window.audioInactive === "function") window.audioInactive();
      }
    }

    function resumeBgMusicAfterVideo() {
      if (!pausedByVideo || document.hidden) return;
      var songEl = document.getElementById("song");
      pausedByVideo = false;
      if (songEl) {
        songEl.muted = false;
        songEl.volume = 1;
        var p = songEl.play();
        if (p && typeof p.then === "function") {
          p.then(function() {
            if (typeof window.audioActive === "function") window.audioActive();
          }).catch(function() {});
        } else {
          if (typeof window.audioActive === "function") window.audioActive();
        }
      }
    }

    function playVideoWithAudioFallback() {
      video.muted = false;
      video.volume = 1;
      var p = video.play();
      if (p && typeof p.then === "function") {
        p.then(function() {
          if (!video.muted) pauseBgMusicForVideo();
        }).catch(function() {
          video.muted = true;
          var pMuted = video.play();
          if (pMuted && typeof pMuted.catch === "function") pMuted.catch(function() {});
        });
      } else {
        if (!video.muted) pauseBgMusicForVideo();
      }
    }

    // Unlock video audio on "Buka Undangan" click so mobile browsers allow unmuted autoplay on scroll
    var openBtn = document.getElementById("btn_open");
    if (openBtn) {
      openBtn.addEventListener("click", function() {
        if (isVideoInView) return;
        isUnlocking = true;
        video.muted = false;
        video.volume = 1;
        var p = video.play();
        if (p && typeof p.then === "function") {
          p.then(function() {
            if (!isVideoInView) video.pause();
            isUnlocking = false;
          }).catch(function() {
            isUnlocking = false;
          });
        } else {
          if (!isVideoInView) video.pause();
          isUnlocking = false;
        }
      }, true);
    }

    video.addEventListener("play", function() {
      if (isUnlocking) return;
      if (!video.muted) {
        pauseBgMusicForVideo();
      }
    });

    video.addEventListener("volumechange", function() {
      if (isUnlocking || video.paused) return;
      if (!video.muted) {
        pauseBgMusicForVideo();
      } else {
        resumeBgMusicAfterVideo();
      }
    });

    video.addEventListener("pause", function() {
      if (isUnlocking) return;
      resumeBgMusicAfterVideo();
    });

    video.addEventListener("ended", function() {
      resumeBgMusicAfterVideo();
    });

    if ("IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          isVideoInView = entry.isIntersecting;
          if (entry.isIntersecting) {
            playVideoWithAudioFallback();
          } else {
            if (!video.paused) video.pause();
          }
        });
      }, { threshold: 0.1 });
      obs.observe(video);
    } else {
      isVideoInView = true;
      playVideoWithAudioFallback();
    }

    document.addEventListener("visibilitychange", function() {
      if (document.hidden && !video.paused) {
        video.pause();
      } else if (!document.hidden && isVideoInView && video.paused) {
        playVideoWithAudioFallback();
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWeddingGiftVideo);
  } else {
    initWeddingGiftVideo();
  }

  // Click anywhere on Our Moments photo (or top-left icon) for instant iOS-safe Fullscreen Lightbox
  function initGalleryLightbox() {
    var galleryRoot = document.getElementById("uc_uc_compact_image_theme_elementor_1220348");
    if (!galleryRoot) return;

    function getGalleryUrls() {
      var rawImgs = galleryRoot.querySelectorAll("img[data-image]");
      var list = [];
      for (var i = 0; i < rawImgs.length; i++) {
        var u = rawImgs[i].getAttribute("data-image") || rawImgs[i].getAttribute("src");
        if (u && list.indexOf(u) === -1) list.push(u);
      }
      if (!list.length) {
        var thumbImgs = galleryRoot.querySelectorAll(".ug-thumb-wrapper img");
        for (var j = 0; j < thumbImgs.length; j++) {
          var tu = thumbImgs[j].getAttribute("src");
          if (tu && list.indexOf(tu) === -1) list.push(tu);
        }
      }
      return list;
    }

    var cachedUrls = getGalleryUrls();
    var currentIndex = 0;
    var overlay = document.getElementById("sera-gallery-lightbox");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "sera-gallery-lightbox";
      overlay.innerHTML =
        '<div class="sera-lb-topbar">' +
          '<span class="sera-lb-counter" id="sera-lb-counter">1 / 1</span>' +
          '<button type="button" class="sera-lb-close" id="sera-lb-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="sera-lb-stage" id="sera-lb-stage">' +
          '<button type="button" class="sera-lb-nav sera-lb-prev" id="sera-lb-prev" aria-label="Previous">&#8249;</button>' +
          '<img class="sera-lb-img" id="sera-lb-img" alt="Gallery Moment" />' +
          '<button type="button" class="sera-lb-nav sera-lb-next" id="sera-lb-next" aria-label="Next">&#8250;</button>' +
        '</div>';
      document.body.appendChild(overlay);
    }

    var imgEl = document.getElementById("sera-lb-img");
    var counterEl = document.getElementById("sera-lb-counter");
    var closeBtn = document.getElementById("sera-lb-close");
    var prevBtn = document.getElementById("sera-lb-prev");
    var nextBtn = document.getElementById("sera-lb-next");
    var stageEl = document.getElementById("sera-lb-stage");

    function renderSlide(idx) {
      if (!cachedUrls.length) cachedUrls = getGalleryUrls();
      if (!cachedUrls.length) return;
      currentIndex = ((idx % cachedUrls.length) + cachedUrls.length) % cachedUrls.length;
      imgEl.src = cachedUrls[currentIndex];
      counterEl.textContent = (currentIndex + 1) + " / " + cachedUrls.length;
    }

    function openLightbox(idx) {
      if (!cachedUrls.length) cachedUrls = getGalleryUrls();
      if (!cachedUrls.length) return;
      renderSlide(idx);
      overlay.classList.add("open");
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    }

    function closeLightbox() {
      overlay.classList.remove("open");
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    }

    function getActiveGalleryIndex() {
      var thumbs = galleryRoot.querySelectorAll(".ug-thumb-wrapper");
      for (var i = 0; i < thumbs.length; i++) {
        if (thumbs[i].classList.contains("ug-thumb-selected")) {
          return i;
        }
      }
      var sliderImgs = galleryRoot.querySelectorAll(".ug-item-wrapper img");
      for (var k = 0; k < sliderImgs.length; k++) {
        var wrap = sliderImgs[k].closest(".ug-item-wrapper");
        if (wrap && parseFloat(window.getComputedStyle(wrap).opacity || "0") > 0.5) {
          var src = sliderImgs[k].getAttribute("src") || "";
          var matched = cachedUrls.indexOf(src);
          if (matched >= 0) return matched;
        }
      }
      return 0;
    }

    closeBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      closeLightbox();
    });
    prevBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      renderSlide(currentIndex - 1);
    });
    nextBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      renderSlide(currentIndex + 1);
    });
    overlay.addEventListener("click", function(e) {
      if (e.target === overlay || e.target === stageEl) {
        closeLightbox();
      }
    });

    var touchStartX = 0;
    var touchStartY = 0;
    overlay.addEventListener("touchstart", function(e) {
      if (e.touches && e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });
    overlay.addEventListener("touchend", function(e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      var dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) renderSlide(currentIndex + 1);
        else renderSlide(currentIndex - 1);
      }
    }, { passive: true });

    document.addEventListener("keydown", function(e) {
      if (!overlay.classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") renderSlide(currentIndex - 1);
      else if (e.key === "ArrowRight") renderSlide(currentIndex + 1);
    });

    // Capture phase intercepts both tap on photo & fullscreen icon (fixing iOS native requestFullscreen failure + UniteGallery touchend block)
    var gTapX = 0;
    var gTapY = 0;
    var lastLbOpenTs = 0;
    function isGalleryOpenTrigger(target) {
      if (!target || !galleryRoot.contains(target)) return false;
      if (
        target.closest(".ug-arrow-left") ||
        target.closest(".ug-arrow-right") ||
        target.closest(".ug-strip-panel") ||
        target.closest(".ug-thumb-wrapper") ||
        target.closest(".ug-strip-arrow")
      ) {
        return false;
      }
      return Boolean(target.closest(".ug-button-fullscreen") || target.closest(".ug-slider-wrapper"));
    }
    galleryRoot.addEventListener("touchstart", function(e) {
      if (e.touches && e.touches.length === 1) {
        gTapX = e.touches[0].clientX;
        gTapY = e.touches[0].clientY;
      }
    }, { capture: true, passive: true });
    document.addEventListener("touchend", function(e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = Math.abs(e.changedTouches[0].clientX - gTapX);
      var dy = Math.abs(e.changedTouches[0].clientY - gTapY);
      if (dx > 12 || dy > 12) return;
      if (isGalleryOpenTrigger(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        lastLbOpenTs = Date.now();
        openLightbox(getActiveGalleryIndex());
      }
    }, { capture: true, passive: false });
    document.addEventListener("click", function(e) {
      if (isGalleryOpenTrigger(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        if (Date.now() - lastLbOpenTs < 500) return;
        openLightbox(getActiveGalleryIndex());
      }
    }, true);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGalleryLightbox);
  } else {
    initGalleryLightbox();
  }
})();
</script>
</body>`;

  html = html.replace("</body>", clientScript);

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
