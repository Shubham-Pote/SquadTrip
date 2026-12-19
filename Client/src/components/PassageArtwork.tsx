import original from '../pages/passage.webp';
import background from '../pages/passage-background.webp';

// All contours use the original 1672 × 941 painting's coordinates. Keep the
// source registered to the plate so individual pieces can move independently.
function Layer({ name, outline }: { name: string; outline: string }) {
  return (
    <g className={name}>
      <clipPath id={`cut-${name}`}><path d={outline} /></clipPath>
      <use href="#painting" clipPath={`url(#cut-${name})`} />
    </g>
  );
}

const train = [
  'M669 784V768Q675 762 691 760V784Z',
  'M690 784V760L720 753V783Z',
  'M719 783V753L768 743V781Z',
  'M767 781V743L780 739L855 731V778Z',
  'M854 778V731L863 728L977 721V776Z',
  'M976 776V721L1094 714V774Z',
  'M1093 774V714L1221 705V772Z',
  'M1220 772V705L1296 697L1306 693L1327 694L1333 690L1398 687Q1425 688 1430 707L1437 737V765L1431 770Z',
];

export default function PassageArtwork() {
  return (
    <>
      <defs>
        <image id="painting" href={original} width="1672" height="941" />
        <image id="landscape" href={background} width="1672" height="941" />
        <mask id="behind-bloom">
          <path fill="white" filter="url(#soft-edge)" d="M168 756L193 696L235 685L267 736L218 761L196 799Z" />
        </mask>
        <clipPath id="art-frame"><rect y="41" width="1672" height="858" /></clipPath>
        <filter id="soft-edge"><feGaussianBlur stdDeviation="8" /></filter>
        <mask id="valley-blend">
          <path filter="url(#soft-edge)" fill="white"
            d="M220 666L340 636L948 650L1300 592L1410 649V670L1250 683L780 717L640 750L530 797L290 761Z" />
        </mask>
        {/* Key out parchment around the delicate twigs and between the leaves. */}
        <filter id="leaf-edges" colorInterpolationFilters="sRGB">
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 -10 1 7.45" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <use href="#landscape" />
      <Layer name="frame" outline="M0 0H1672V41H0Z M0 899H1672V941H0Z" />
      <use className="valley" href="#painting" mask="url(#valley-blend)" pointerEvents="none" />
      <Layer name="river" outline="M667 787L1460 775L1440 899H420L520 821L672 813Z" />
      <g mask="url(#behind-bloom)">
        <use href="#landscape" x="-80" />
      </g>
      <g className="train">
        {train.map((outline, i) =>
          <Layer key={i} name={i === train.length - 1 ? 'locomotive' : `coach-${i}`} outline={outline} />
        )}
      </g>
      <g clipPath="url(#art-frame)">
        <g className="twig">
          <g filter="url(#leaf-edges)">
            <Layer name="branch" outline="M0 44H158L166 48L227 46L389 60V140L347 157L248 167L221 226L126 208L81 249L0 268Z" />
          </g>
        </g>
        <Layer name="left-trunk" outline="M0 659L25 615L42 577L45 524L69 511L28 464L89 438L189 453L159 471L129 477L91 513L82 561L84 577L105 558L116 531L194 540L248 571L193 610L141 584L103 598L61 650L40 704L0 735Z" />
        <Layer name="right-trunk" outline="M1672 608V565L1637 559L1618 584L1619 494L1672 452L1650 417L1549 436L1596 487L1589 568L1563 558L1584 517L1495 492L1454 555L1471 579L1536 580L1590 611L1606 714L1630 672L1627 631Z" />
        <g filter="url(#leaf-edges)">
          <Layer name="left-crown" outline="M0 350H260V498L183 496L145 467L103 463L58 478L38 519H0Z" />
          <Layer name="left-bough" outline="M80 539L94 488L151 480L177 484L190 500L265 500L323 546L316 617H218L213 575L122 564L84 558Z" />
          <Layer name="right-crown" outline="M1497 443L1522 383L1583 375L1608 351H1672V481L1618 473L1588 455L1542 463Z" />
          <Layer name="right-bough" outline="M1379 588V508L1436 469L1476 438L1543 448L1599 496L1604 569L1544 549L1510 558L1471 565L1453 591Z" />
          <Layer name="east-leaves" outline="M1600 506L1672 476V615L1640 603L1605 566Z" />
        </g>
        <Layer name="east-flowers" outline="M1439 686L1443 636L1485 582L1550 574L1605 597L1672 593V899H1403L1435 826L1480 781L1544 721L1510 707Z" />
        <Layer name="west-flowers" outline="M0 537L46 517L57 584L23 617L10 695L65 655L96 644L114 682L61 732L0 859Z" />
        <g className="peacock">
          <Layer name="tail" outline="M109 707L67 736L41 753L0 865V899H64L86 853L106 789L119 731Z" />
          <Layer name="body" outline="M68 744Q87 698 129 686L154 684L162 712L132 756L138 773L150 778L134 782L126 749L120 758L120 777L130 782L111 787L115 753L112 735Z" />
          <g className="neck">
            <Layer name="plumage" outline="M144 655L154 652Q152 665 163 673Q184 709 144 732L127 736L149 707L152 691L141 685Q154 690 144 666Z" />
            <g className="head">
              <Layer name="crest" outline="M145 647L129 651L131 632L141 624H151L154 642Z" />
              <Layer name="beak" outline="M143 659Q141 636 155 639Q162 639 164 646Q173 646 174 654L163 653Q160 658 152 658L149 664Z" />
              <ellipse className="eyelid" cx="156" cy="648" rx="5" ry="2.4" fill="#164260" opacity="0" />
            </g>
          </g>
        </g>
        <Layer name="bloom" outline="M168 759L170 722L185 724L192 732L198 723L190 698L207 705L211 691L222 705L235 692L238 712L254 708L247 726L264 732L241 746L221 743L198 779L193 818L184 812L189 772Z" />
      </g>
    </>
  );
}
