const rewriteToCdn = (url?: string | null): string => {
  if (!url || typeof url !== 'string') return '';
  return url
    .replace(/https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/undangan\//g, 'https://cdn.serastory.com/')
    .replace(/https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//g, 'https://cdn.serastory.com/');
};
import { supabase as publicSupabase } from './supabase';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://sdnuzcdcaxuydoyocqgj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Use admin client if running on server with service role key to bypass RLS for subscriptions
const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } })
  : publicSupabase;

export const isDefaultStorageUrl = (url?: string | null): boolean => {
  if (!url || typeof url !== 'string') return false;
  const decoded = decodeURIComponent(url).toLowerCase();
  return (
    decoded.includes('/undangan/defaults') ||
    decoded.includes('/website serastory') ||
    decoded.includes('a3e99edc-aab7-4a84-b0c6-986a2fd0b0bf/a99bab7e-6ed3-48f5-bc1d-23f134794f20') ||
    decoded.includes('/image/pre-wedding/1.jpg') ||
    decoded.includes('/image/pre-wedding/2.jpg') ||
    decoded.includes('/image/pre-wedding/3.jpg') ||
    decoded.includes('/image/pre-wedding/4.jpg') ||
    decoded.includes('/image/pre-wedding/5.jpg') ||
    decoded.includes('/image/pre-wedding/groom.jpg') ||
    decoded.includes('/image/pre-wedding/bride.jpg')
  );
};

export interface DbGuest {
  id: string;
  project_id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  group_name?: string | null;
  seat_label?: string | null;
  invitation_slug?: string | null;
  is_vip: boolean;
  notes?: string | null;
  created_at: string;
}

export interface DbProject {
  id: string;
  user_id: string;
  subscription_id?: string | null;
  template_id: string;
  project_name: string;
  github_repo?: string | null;
  site_url?: string | null;
  custom_domain?: string | null;
  status: string;
  bride_name?: string | null;
  groom_name?: string | null;
  wedding_date?: string | null;
  wedding_time?: string | null;
  venue_name?: string | null;
  venue_address?: string | null;
  venue_maps_url?: string | null;
  color_theme?: string | null;
  font_choice?: string | null;
  music_url?: string | null;
  love_story?: string | null;
  photo_urls?: string[] | null;
  video_urls?: string[] | null;
  events?: unknown;
  rundown?: unknown;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
  bride_nickname?: string | null;
  bride_father?: string | null;
  bride_father_deceased?: boolean | null;
  bride_mother?: string | null;
  bride_mother_deceased?: boolean | null;
  groom_nickname?: string | null;
  groom_father?: string | null;
  groom_father_deceased?: boolean | null;
  groom_mother?: string | null;
  groom_mother_deceased?: boolean | null;
  bride_instagram?: string | null;
  groom_instagram?: string | null;
  bride_photo_url?: string | null;
  groom_photo_url?: string | null;
  religion?: string | null;
  gallery_photos?: unknown;
  cover_photo_url?: string | null;
  opening_photo_url?: string | null;
  love_story_items?: unknown;
  live_stream_url?: string | null;
  live_stream_label?: string | null;
  payment_accounts?: unknown;
  wishlist_url?: string | null;
  wishlist_note?: string | null;
  health_protocol?: string | null;
  hashtag?: string | null;
  countdown_target?: string | null;
  has_dresscode?: boolean | null;
  has_cashless?: boolean | null;
  dresscode_colors?: unknown;
  wizard_step: number;
  wizard_completed: boolean;
  subscriptions?: {
    status: string;
    expires_at?: string | null;
    packages: {
      has_rsvp: boolean;
      has_amplop_digital: boolean;
      has_guestbook: boolean;
      has_live_slideshow: boolean;
      has_ganti_warna: boolean;
      has_ganti_font: boolean;
      has_kombinasi_desain: boolean;
      has_rsvp_custom: boolean;
      has_rundown: boolean;
      has_love_story: boolean;
      has_hitung_mundur: boolean;
      has_request_musik: boolean;
      has_free_reschedule: boolean;
    } | null;
  } | null;
}

export interface DbEvent {
  id: string;
  project_id: string;
  event_type: string;
  custom_label?: string | null;
  event_date: string;
  event_time?: string | null;
  end_time?: string | null;
  venue_name: string;
  venue_address?: string | null;
  venue_maps_url?: string | null;
  venue_photo_url?: string | null;
  dresscode?: string | null;
  notes?: string | null;
  sort_order: number;
  created_at: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface DbWish {
  id: string;
  project_id: string;
  guest_id?: string | null;
  name: string;
  message: string;
  is_approved: boolean;
  created_at: string;
}

export interface DbRsvp {
  id: string;
  project_id: string;
  guest_id?: string | null;
  guest_name?: string | null;
  attendance?: string | null;
  pax?: number | null;
  message?: string | null;
  created_at?: string;
}

export interface ResolvedData {
  guest: DbGuest | null;
  project: DbProject | null;
  events: DbEvent[] | null;
  wishes: DbWish[] | null;
  stats: {
    attending: number;
    wishes: number;
  };
  existingRsvp?: DbRsvp | null;
}

export async function resolveProjectData(slug?: string, host?: string, guestName?: string): Promise<ResolvedData> {
  const result: ResolvedData = {
    guest: null,
    project: null,
    events: null,
    wishes: null,
    stats: { attending: 156, wishes: 43 } // UI defaults
  };

  try {
    let projectId = process.env.NEXT_PUBLIC_PROJECT_ID || '';
    if (projectId === 'undefined') {
      projectId = '';
    }

    const cleanHost = host ? host.split(':')[0].toLowerCase() : '';
    const isLocalhost = cleanHost === 'localhost' || cleanHost === '127.0.0.1';

    // 1. Resolve guest by slug if provided
    if (slug) {
      const { data: guestData, error: guestError } = await supabase
        .from('guests')
        .select('*')
        .eq('invitation_slug', slug)
        .maybeSingle();

      if (guestData && !guestError) {
        result.guest = guestData;
        projectId = guestData.project_id;
      }
    }

    // 2. Resolve by host if not localhost
    if (cleanHost && !isLocalhost) {
      const subdomain = cleanHost.replace('.serastory.com', '').replace('.vercel.app', '');
      const { data: matchedProjects } = await supabase
        .from('projects')
        .select('id')
        .or(`site_url.ilike.%${cleanHost}%,custom_domain.ilike.%${cleanHost}%,project_name.eq.${subdomain}`)
        .limit(1);

      if (matchedProjects && matchedProjects.length > 0) {
        projectId = matchedProjects[0].id;
      }
    }

    // 3. Fetch project details
    if (projectId) {
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .maybeSingle();

      if (projectData && !projectError) {
        let subscriptionData: any = null;
        if (projectData.subscription_id) {
          try {
            const { data: sub } = await supabase
              .from('subscriptions')
              .select('status, expires_at, packages(*)')
              .eq('id', projectData.subscription_id)
              .maybeSingle();
            subscriptionData = sub;
          } catch {}
        }
        const { data: weddingData } = await supabase
          .from('wedding_details')
          .select('*')
          .eq('project_id', projectId)
          .maybeSingle();

        result.project = {
          ...projectData,
          ...(weddingData || {}),
          id: projectData.id,
          project_id: projectData.id,
          wedding_details_id: weddingData?.id
        };

        // Filter out default template storage assets from gallery_photos
        if (result.project && Array.isArray(result.project.gallery_photos)) {
          result.project.gallery_photos = (result.project.gallery_photos as (string | { url?: string; public_url?: string })[])
            .filter((item) => {
              const url = typeof item === 'string' ? item : item?.url || item?.public_url || '';
              return url && !isDefaultStorageUrl(url);
            });
        }

        // 4. Fetch events
        const { data: eventsData } = await supabase
          .from('project_events')
          .select('*')
          .eq('project_id', projectId)
          .order('sort_order', { ascending: true });

        result.events = eventsData || [];

        // Fallback for wedding_date if null
        if (result.project && !result.project.wedding_date) {
          if (result.project.countdown_target) {
            result.project.wedding_date = result.project.countdown_target.split('T')[0];
          } else if (result.events && result.events.length > 0) {
            result.project.wedding_date = result.events[0].event_date;
          }
        }

        // 5. Fetch wishes (approved guestbook entries)
        const { data: wishesData } = await supabase
          .from('guestbook_entries')
          .select('*')
          .eq('project_id', projectId)
          .eq('is_approved', true)
          .order('created_at', { ascending: false });

        result.wishes = wishesData || [];
        // 5.5 Fetch love story items (checking love_stories table first, then love_story_items table)
        let loveStories: any[] = [];
        let loveStoryIntro: string = "";

        // Check love_stories table (primary source saved by ProjectWizard)
        const { data: lsTable } = await supabase
          .from("love_stories")
          .select("*")
          .eq("project_id", projectId)
          .maybeSingle();

        if (lsTable) {
          if (lsTable.intro_text) {
            loveStoryIntro = lsTable.intro_text;
          }
          if (Array.isArray(lsTable.items) && lsTable.items.length > 0) {
            loveStories = lsTable.items.map((item: any, idx: number) => {
              const rawDate = item.date || item.year || "";
              let formattedDate = rawDate;
              if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
                const [y, m, d] = rawDate.split("-");
                formattedDate = `${d}.${m}.${y}`;
              }
              return {
                id: item.id || String(idx + 1),
                year: formattedDate,
                date: formattedDate,
                title: item.title || "",
                desc: item.description || item.desc || item.story || "",
                story: item.description || item.desc || item.story || "",
                description: item.description || item.desc || item.story || "",
                photo_url: item.photo_url || "",
                order: item.order !== undefined ? item.order : (item.sort_order !== undefined ? item.sort_order : idx + 1)
              };
            });
          }
        }

        // Fallback to love_story_items table if loveStories is still empty
        if (loveStories.length === 0) {
          const { data: loveStoryData } = await supabase
            .from("love_story_items")
            .select("*")
            .eq("project_id", projectId)
            .order("sort_order", { ascending: true });

          if (loveStoryData && loveStoryData.length > 0) {
            loveStories = loveStoryData.map((item: any, idx: number) => {
              const rawDate = item.year || item.date || "";
              let formattedDate = rawDate;
              if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
                const [y, m, d] = rawDate.split("-");
                formattedDate = `${d}.${m}.${y}`;
              }
              return {
                id: item.id || String(idx + 1),
                year: formattedDate,
                date: formattedDate,
                title: item.title || "",
                desc: item.description || item.desc || item.story || "",
                story: item.description || item.desc || item.story || "",
                description: item.description || item.desc || item.story || "",
                order: item.sort_order !== undefined ? item.sort_order : idx + 1
              };
            });
          }
        }

        // Fallback to embedded fields in project
        if (loveStories.length === 0 && result.project) {
          const rawEmbedded = (result.project as any)?.love_story_items || (result.project as any)?.wedding_stories;
          if (Array.isArray(rawEmbedded)) {
            loveStories = rawEmbedded;
          } else if (typeof rawEmbedded === "string") {
            try { loveStories = JSON.parse(rawEmbedded); } catch {}
          }
        }

        if (result.project) {
          result.project.love_story_items = loveStories;
          if (loveStoryIntro && !result.project.love_story) {
            result.project.love_story = loveStoryIntro;
          }
        }

        // 6. Fetch RSVP attendance stats (attending sum)
        const { data: rsvpData } = await supabase
          .from('rsvp')
          .select('pax')
          .eq('project_id', projectId)
          .eq('attendance', 'hadir');

        const totalAttending = rsvpData?.reduce((acc, curr) => acc + (curr.pax || 1), 0) || 0;

        result.stats = {
          attending: totalAttending > 0 ? totalAttending : 156, // fallback to mock UI default if 0
          wishes: result.wishes ? result.wishes.length : 43
        };

        // 6.5 Check existing RSVP for this guest
        const nameToCheck = result.guest?.name || (guestName && guestName !== 'Guest Name' && guestName !== 'Special Guest' ? guestName : slug);
        if (projectId && nameToCheck) {
          try {
            let rsvpQ = supabase
              .from('rsvp')
              .select('*')
              .eq('project_id', projectId);

            if (result.guest?.id) {
              rsvpQ = rsvpQ.eq('guest_id', result.guest.id);
            } else {
              rsvpQ = rsvpQ.ilike('guest_name', nameToCheck);
            }

            const { data: existingRsvpData } = await rsvpQ.order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (existingRsvpData) {
              result.existingRsvp = existingRsvpData;
            }
          } catch (rsvpErr) {
            console.error('Error checking existing RSVP:', rsvpErr);
          }
        }
      }
    }
  } catch (error) {
    console.error('Error resolving project data from Supabase:', error);
  }

  if (result.project) {
    const p = result.project as any;
    if (p.cover_photo_url) p.cover_photo_url = rewriteToCdn(p.cover_photo_url);
    if (p.opening_photo_url) p.opening_photo_url = rewriteToCdn(p.opening_photo_url);
    if (p.bride_photo_url) p.bride_photo_url = rewriteToCdn(p.bride_photo_url);
    if (p.groom_photo_url) p.groom_photo_url = rewriteToCdn(p.groom_photo_url);
    if (p.music_url) p.music_url = rewriteToCdn(p.music_url);
    if (Array.isArray(p.gallery_photos)) {
      p.gallery_photos = p.gallery_photos.map((item: any) => {
        if (typeof item === 'string') return rewriteToCdn(item);
        if (item && item.url) return { ...item, url: rewriteToCdn(item.url) };
        return item;
      });
    }
  }

  return result;
}
