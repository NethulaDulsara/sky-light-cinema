const { supabase, throwIfError } = require('../db/supabase');

// Default Offers & Giveaways shown on the homepage carousel and the /offers page.
const DEFAULT_OFFERS = [
  {
    title: 'Enjoy 10% Off Slushies',
    description:
      'Enjoy 10% off any slushie at the concessions counter when you show your booking.',
    badge: '10% OFF',
    image:
      'https://images.unsplash.com/photo-1572490122747-3968b75bb8ef?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80',
    ctaLabel: 'Explore More',
    ctaLink: '/movie/category/nowShowing',
    enabled: true,
  },
  {
    title: '20% Off on Movie Tickets',
    description:
      '20% off standard tickets on selected weekday screenings. Applied automatically at checkout.',
    badge: '20% OFF',
    image:
      'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80',
    ctaLabel: 'Explore More',
    ctaLink: '/movie/category/nowShowing',
    enabled: true,
  },
  {
    title: 'Buy One Get One Free on IMAX Tickets',
    description:
      'Buy one IMAX ticket and get a second free for the same screening. While stocks last.',
    badge: 'BOGO',
    image:
      'https://images.unsplash.com/photo-1485846234645-a62644f84728?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80',
    ctaLabel: 'Explore More',
    ctaLink: '/movie/category/nowShowing',
    enabled: true,
  },
  {
    title: 'Earn 5% Loyalty Points',
    description:
      'Earn loyalty points on every booking and redeem them for free tickets and concessions.',
    badge: 'LOYALTY',
    image:
      'https://images.unsplash.com/photo-1518623489648-a173ef7824f3?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80',
    ctaLabel: 'Join Privilege',
    ctaLink: '/privilege',
    enabled: true,
  },
];

const DEFAULT_FORMATS = [
  { name: '2D', priceMultiplier: 1, enabled: true },
  { name: '3D', priceMultiplier: 1.25, enabled: true },
  { name: 'IMAX', priceMultiplier: 1.6, enabled: true },
  { name: '4DX', priceMultiplier: 1.8, enabled: true },
];

const formatSettings = row => {
  if (!row) return null;
  return {
    _id: String(row.id),
    formats: Array.isArray(row.formats) && row.formats.length ? row.formats : DEFAULT_FORMATS,
    convenienceFeeRate: Number(row.convenience_fee_rate),
    vatRate: Number(row.vat_rate),
    weekendSurcharge: Number(row.weekend_surcharge),
    peakSurcharge: Number(row.peak_surcharge),
    peakStartHour: Number(row.peak_start_hour),
    peakEndHour: Number(row.peak_end_hour),
    refundWindowHours: Number(row.refund_window_hours),
    heroMovieIds: Array.isArray(row.hero_movie_ids) ? row.hero_movie_ids : [],
    offers: Array.isArray(row.offers) && row.offers.length ? row.offers : DEFAULT_OFFERS,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const Settings = {
  async getSingleton() {
    let { data, error } = await supabase
      .from('settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    throwIfError(error);

    if (!data) {
      const inserted = await supabase
        .from('settings')
        .upsert(
          {
            id: 1,
            formats: DEFAULT_FORMATS,
            offers: DEFAULT_OFFERS,
          },
          { onConflict: 'id' }
        )
        .select()
        .single();
      throwIfError(inserted.error);
      data = inserted.data;
    } else if (!Array.isArray(data.offers) || data.offers.length === 0) {
      const updated = await supabase
        .from('settings')
        .update({ offers: DEFAULT_OFFERS })
        .eq('id', 1)
        .select()
        .single();
      throwIfError(updated.error);
      data = updated.data;
    }

    return formatSettings(data);
  },

  async updateSingleton(updates) {
    // Ensure singleton row exists first.
    await this.getSingleton();

    const payload = {};
    if (updates.formats !== undefined) payload.formats = updates.formats;
    if (updates.convenienceFeeRate !== undefined) payload.convenience_fee_rate = Number(updates.convenienceFeeRate);
    if (updates.vatRate !== undefined) payload.vat_rate = Number(updates.vatRate);
    if (updates.weekendSurcharge !== undefined) payload.weekend_surcharge = Number(updates.weekendSurcharge);
    if (updates.peakSurcharge !== undefined) payload.peak_surcharge = Number(updates.peakSurcharge);
    if (updates.peakStartHour !== undefined) payload.peak_start_hour = Number(updates.peakStartHour);
    if (updates.peakEndHour !== undefined) payload.peak_end_hour = Number(updates.peakEndHour);
    if (updates.refundWindowHours !== undefined) payload.refund_window_hours = Number(updates.refundWindowHours);
    if (updates.offers !== undefined) payload.offers = updates.offers;
    if (updates.heroMovieIds !== undefined) payload.hero_movie_ids = updates.heroMovieIds;

    const { data, error } = await supabase
      .from('settings')
      .update(payload)
      .eq('id', 1)
      .select()
      .single();
    throwIfError(error);
    return formatSettings(data);
  },
};

module.exports = Settings;
