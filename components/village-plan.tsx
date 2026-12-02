export const PLAN_W = 920;
export const PLAN_H = 1280;

const columns = [
  { x: 114, w: 148 },
  { x: 308, w: 150 },
  { x: 534, w: 150 },
  { x: 730, w: 148 },
];

const gridRows = [
  { y: 522, h: 92, street: "Lanai", start: 8 },
  { y: 660, h: 96, street: "Kona", start: 12 },
  { y: 792, h: 96, street: "Hawaii Avenue", start: 16 },
  { y: 924, h: 90, street: "Hawaii Avenue", start: 20 },
  { y: 1046, h: 84, street: "Kauai", start: 24 },
];

export function VillagePlan() {
  return (
    <svg viewBox={`0 0 ${PLAN_W} ${PLAN_H}`} width={PLAN_W} height={PLAN_H} role="group" aria-label="Village map with streets and blocks">
      <rect width={PLAN_W} height={PLAN_H} fill="#e5f0e6" />
      <Trees />
      <Road x={16} y={24} w={54} h={250} label="Mabalacat" vertical />
      <Road x={390} y={24} w={96} h={220} />
      <Pad x={78} y={28} w={300} h={148} fill="#ead9b8" label="Commercial" />
      <Amenities />
      <Block x={86} y={184} w={136} h={50} n={3} street="Honolulu" />
      <Block x={232} y={184} w={136} h={50} n={4} street="Honolulu" />
      <Block x={620} y={168} w={230} h={62} n={1} street="Maui" />
      <Road x={78} y={242} w={300} h={32} label="Honolulu Street" />
      <Road x={500} y={238} w={378} h={34} label="Maui Street" />
      <circle cx={448} cy={268} r={26} fill="#5c564e" />
      <circle cx={448} cy={268} r={11} fill="#8fb56a" />
      <Block x={86} y={282} w={136} h={50} n={5} street="Layson" />
      <Block x={232} y={282} w={136} h={50} n={6} street="Layson" />
      <Road x={78} y={340} w={300} h={32} label="Layson Street" />
      <Block x={560} y={282} w={300} h={148} n={2} street="Lanai" />
      <Block x={86} y={380} w={210} h={52} n={7} street="Oahu" />
      <Road x={78} y={440} w={470} h={32} label="Oahu Street" />
      <Road x={78} y={514} w={28} h={754} />
      <Road x={270} y={514} w={30} h={754} />
      <Road x={466} y={480} w={58} h={788} label="Hawaii Avenue" vertical />
      <Road x={692} y={514} w={30} h={754} />
      <Road x={70} y={480} w={816} h={34} label="Lanai Street" labelX={250} />
      <Road x={78} y={620} w={808} h={34} label="Kona Street" labelX={250} />
      <Road x={114} y={762} w={344} h={24} />
      <Road x={534} y={762} w={344} h={24} />
      <Road x={114} y={894} w={344} h={22} />
      <Road x={534} y={894} w={344} h={22} />
      <Road x={114} y={1020} w={344} h={20} />
      <Road x={534} y={1020} w={344} h={20} />
      <Road x={70} y={1136} w={816} h={32} label="Kauai Street" labelX={250} />
      {gridRows.map((row) =>
        columns.map((column, index) => (
          <Block
            key={`${row.start}-${index}`}
            x={column.x}
            y={row.y}
            w={column.w}
            h={row.h}
            n={row.start + index}
            street={row.street}
          />
        )),
      )}
      <Block x={114} y={1176} w={148} h={56} n={28} street="Hana" />
      <Block x={308} y={1176} w={376} h={56} n={29} street="Hana" />
      <Road x={70} y={1240} w={816} h={30} label="Hana Street" labelX={220} />
      <Compass />
    </svg>
  );
}

function Amenities() {
  return (
    <g pointerEvents="none">
      <rect x={508} y={30} width={380} height={132} rx={16} fill="#c9b79a" />
      <rect x={500} y={22} width={388} height={132} rx={16} fill="#d5e8c8" />
      <text x={580} y={48} textAnchor="middle" fontSize="15" fontWeight="700" fill="#2d5340">
        Amenities
      </text>
      <ellipse cx={572} cy={96} rx={48} ry={32} fill="#b7d59a" />
      <circle cx={572} cy={92} r={14} fill="#e7c56a" />
      <rect x={632} y={68} width={72} height={46} rx={8} fill="#c9846a" />
      <rect x={640} y={76} width={56} height={26} rx={4} fill="#f3d2c4" />
      <rect x={724} y={46} width={140} height={78} rx={24} fill="#8ec4dd" />
      <rect x={738} y={58} width={112} height={26} rx={13} fill="#c5e4f2" opacity={0.9} />
      <text x={794} y={108} textAnchor="middle" fontSize="13" fontWeight="700" fill="#1d4e68">
        Pool
      </text>
    </g>
  );
}

function Road({
  x,
  y,
  w,
  h,
  label,
  labelX,
  vertical,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  labelX?: number;
  vertical?: boolean;
}) {
  const textX = labelX ?? x + w / 2;
  const textY = y + h / 2;
  return (
    <g data-street={label || undefined}>
      <rect x={x} y={y + 6} width={w} height={h} rx={8} fill="#4a453f" />
      <rect x={x} y={y} width={w} height={h} rx={8} fill="#6a635b" />
      {label ? (
        <text
          x={textX}
          y={textY}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#f7f1e6"
          fontSize={vertical ? 15 : 14}
          fontWeight="700"
          pointerEvents="none"
          transform={vertical ? `rotate(-90 ${textX} ${textY})` : undefined}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

function Block({
  x,
  y,
  w,
  h,
  n,
  street,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  n: number;
  street: string;
}) {
  return (
    <g data-block={n} data-street={street}>
      <rect x={x} y={y + 8} width={w} height={h} rx={10} fill="#c9b79a" />
      <rect x={x} y={y} width={w} height={h} rx={10} fill="#f6efe2" stroke="#e4d3b8" />
      <text
        x={x + w / 2}
        y={y + h / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={h < 70 ? 18 : 22}
        fontWeight="700"
        fill="#3a2a22"
        pointerEvents="none"
      >
        {n}
      </text>
    </g>
  );
}

function Pad({
  x,
  y,
  w,
  h,
  fill,
  label,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  label: string;
}) {
  return (
    <g pointerEvents="none">
      <rect x={x} y={y + 8} width={w} height={h} rx={16} fill="#c9b79a" />
      <rect x={x} y={y} width={w} height={h} rx={16} fill={fill} />
      <text x={x + w / 2} y={y + h / 2} textAnchor="middle" fontSize="18" fontWeight="700" fill="#3a2a22">
        {label}
      </text>
    </g>
  );
}

function Trees() {
  const spots: Array<[number, number]> = [];
  for (let i = 0; i < 16; i += 1) spots.push([46, 340 + i * 56]);
  for (let i = 0; i < 16; i += 1) spots.push([896, 200 + i * 64]);
  return (
    <g pointerEvents="none">
      {spots.map(([cx, cy], index) => (
        <g key={index}>
          <circle cx={cx} cy={cy + 3} r={8} fill="#2c6844" opacity={0.28} />
          <circle cx={cx} cy={cy} r={8} fill={index % 3 === 0 ? "#4e9464" : "#3d7d52"} />
        </g>
      ))}
    </g>
  );
}

function Compass() {
  return (
    <g transform="translate(46 1196)" pointerEvents="none">
      <circle r={16} fill="#f7f1e6" stroke="#2d5340" strokeWidth={2} />
      <path d="M0 -11 L3.5 2 L0 0 L-3.5 2 Z" fill="#9a3142" />
      <text y={-22} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2d5340">
        N
      </text>
    </g>
  );
}
