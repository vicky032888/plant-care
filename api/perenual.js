export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const apiKey = process.env.PERENUAL_API_KEY;
  if (!apiKey) return res.status(200).json({ found: false, reason: 'no_key' });
  const { query } = req.body;
  if (!query) return res.status(200).json({ found: false });
  try {
    const searchUrl = `https://perenual.com/api/species-list?key=${apiKey}&q=${encodeURIComponent(query)}`;
    const searchResp = await fetch(searchUrl);
    const searchData = await searchResp.json();
    if (!searchData.data || searchData.data.length === 0) return res.status(200).json({ found: false });
    const species = searchData.data[0];
    const detailUrl = `https://perenual.com/api/species/details/${species.id}?key=${apiKey}`;
    const detailResp = await fetch(detailUrl);
    const detail = await detailResp.json();
    const wateringMap = {
      'Frequent': { label: '频繁浇水', detail: '每1-2天浇一次，保持土壤湿润', days: '1-2天' },
      'Average':  { label: '适量浇水', detail: '每5-7天浇一次，表层土干后再浇', days: '5-7天' },
      'Minimum':  { label: '少量浇水', detail: '每10-14天浇一次，耐旱性强', days: '10-14天' },
      'None':     { label: '极少浇水', detail: '每月1-2次，完全干透后再浇', days: '15-30天' },
    };
    const waterKey = detail.watering || 'Average';
    const waterInfo = wateringMap[waterKey] || wateringMap['Average'];
    const sunRaw = Array.isArray(detail.sunlight) ? detail.sunlight : [detail.sunlight || ''];
    const sunMap = {
      'full_shade': '耐阴，适合室内散射光或背阴处',
      'part_shade': '半阴，适合明亮散射光，避免强直射',
      'sun-part_shade': '喜散射光到温和直射，每天4-6小时光照',
      'full_sun': '喜全日照，每天需6小时以上直射光',
      'filtered_shade': '过滤光，适合隔窗或薄帘后的柔和光线',
    };
    const sunKey = (sunRaw[0] || '').toLowerCase().replace(/ /g,'_');
    const sunDetail = sunMap[sunKey] || `光照需求：${sunRaw.join('、') || '适应性较强'}`;
    const poisonHuman = detail.poisonous_to_humans === 1;
    const poisonPet = detail.poisonous_to_pets === 1;
    const poisonNote = (poisonHuman || poisonPet)
      ? `⚠️ 注意：对${poisonHuman?'人':''}${poisonPet?'宠物':''}有毒，请小心放置`
      : '对人和宠物无已知毒性记录';
    return res.status(200).json({
      found: true,
      source: 'Perenual 植物数据库',
      common_name: detail.common_name,
      scientific_name: detail.scientific_name,
      watering: { level: waterKey, label: waterInfo.label, detail: waterInfo.detail, days: waterInfo.days },
      sunlight: { detail: sunDetail },
      poisonous: { note: poisonNote },
    });
  } catch (err) {
    return res.status(200).json({ found: false, reason: err.message });
  }
}
