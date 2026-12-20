// Fixture دائمة: قطيع C01–C18 كما أرسله Alaeddine
// 2026-12-20 (cows_all_cases.csv) + 6 صفوف أخطاء مصممة
// لرفضها كلها. التاريخ المرجعي للاستيراد 2026-12-20
// (DIM وأيام الحمل متسقة معه في الملف الأصلي).
export const C_HERD_REFERENCE_DATE = "2026-12-20"

export const C_HERD_CSV = `ear_tag,name,breed,housing,birth_date,lactation_number,bw_kg,last_calving_date,dim,milk_kg,tb_pct,tp_pct,bcs,calving_bcs,insemination_date,gestation_days,delta_bw_kg,temp_min_c,potential_305_kg,status
C01,Fresh-Ketosis,Holstein,A2,2022-03-15,3,650,2026-12-02,18,34,4.2,3.1,2.5,3.25,,0,,15,,lactating
C02,Peak-ExplicitDBW,Holstein,A2,2022-02-10,3,660,2026-11-18,32,43,3.8,3.2,3.0,3.25,,0,-0.6,15,,lactating
C03,Heifer-L1-Early,Holstein,A2,2024-03-10,1,545,2026-11-05,45,27,3.9,3.2,3.0,3.25,,0,,15,,lactating
C04,Jersey-HighFat-A3,Jersey,A3,2023-01-12,2,435,2026-10-16,65,23,5.2,3.8,3.0,3.25,,0,,15,,lactating
C05,Jersey-LowFCM,Jersey,A2,2022-05-04,3,430,2026-07-23,150,16,4.9,3.6,3.25,3.25,2026-10-16,65,0,15,,lactating
C06,Mid-Tied-A1,Holstein,A1,2022-01-20,3,650,2026-09-01,110,28,3.9,3.2,3.0,3.25,2026-11-30,20,0,15,,lactating
C07,Mid-Balanced-A2,Holstein,A2,2023-04-18,2,640,2026-06-23,180,24,4.0,3.3,3.25,3.25,2026-09-11,100,0,15,,lactating
C08,SARA-Mild,Holstein,A2,2022-04-02,3,650,2026-09-11,100,34,3.3,3.45,3.0,3.25,,0,0,15,,lactating
C09,SARA-Severe,Holstein,A2,2022-03-22,3,645,2026-09-01,110,36,2.95,3.35,3.0,3.25,2026-11-30,20,0,15,,lactating
C10,Late-Thin-BCS,Holstein,A2,2020-09-10,4,630,2026-03-10,285,15,4.3,3.5,2.5,3.25,2026-06-03,200,0.35,15,,lactating
C11,Heat-Mod-22C,Holstein,A2,2022-06-14,3,650,2026-07-23,150,30,3.8,3.2,3.0,3.25,2026-10-16,65,0,22,,lactating
C12,Heat-Severe-28C,Holstein,A2,2022-07-08,3,650,2026-06-23,180,28,3.7,3.1,2.75,3.25,2026-09-11,100,0,28,,lactating
C13,DryOff-Window-55d,Holstein,A2,2022-01-05,3,670,2026-02-13,310,12,4.4,3.6,3.25,3.25,2026-05-09,225,0,15,,lactating
C14,DryOff-Urgent-40d,Holstein,A2,2020-11-02,4,680,2026-02-03,320,10,4.5,3.7,3.5,3.5,2026-04-24,240,0,15,,lactating
C15,Dry-FarOff,Holstein,A2,2022-02-28,3,670,2026-01-14,340,0,,,3.25,3.25,2026-05-09,225,0,15,,dry
C16,Dry-CloseUp-DCAD,Holstein,A2,2022-01-10,3,680,2025-12-20,365,0,,,3.5,3.5,2026-03-30,265,0,15,,dry
C17,Imminent-Calving-277d,Holstein,A2,2020-08-19,4,690,2025-12-05,380,0,,,3.5,3.5,2026-03-18,277,0,15,,dry
C18,High-Potential-2500,Holstein,A2,2023-03-01,2,650,2026-06-03,200,18,4.0,3.3,3.25,3.25,2026-09-01,110,,15,2500,lactating`

// 6 صفوف أخطاء: حلقة مكررة، status مجهول، وزن فارغ في
// عمود حيوي، TB خارج المدى، تاريخ مستحيل، ΔBW غير معقول
export const C_HERD_ERROR_ROWS = `C01,Duplicate-Tag,Holstein,A2,2022-03-15,3,650,2026-12-02,18,34,4.2,3.1,2.5,3.25,,0,,15,,lactating
E02,Unknown-Status,Holstein,A2,2022-03-15,3,650,2026-12-02,18,34,4.2,3.1,3.0,3.25,,0,,15,,milking-pregnant
E03,Missing-Weight,Holstein,A2,2022-03-15,3,,2026-12-02,18,34,4.2,3.1,3.0,3.25,,0,,15,,lactating
E04,TB-Out-Of-Range,Holstein,A2,2022-03-15,3,650,2026-12-02,18,34,12,3.1,3.0,3.25,,0,,15,,lactating
E05,Impossible-Date,Holstein,A2,2026-02-31,3,650,2026-12-02,18,34,4.2,3.1,3.0,3.25,,0,,15,,lactating
E06,DeltaBW-Unreasonable,Holstein,A2,2022-03-15,3,650,2026-12-02,18,34,4.2,3.1,3.0,3.25,,0,-3,15,,lactating`
