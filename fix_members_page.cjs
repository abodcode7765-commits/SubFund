const fs = require('fs');

const content = fs.readFileSync('src/pages/MembersPage.tsx', 'utf8');

// Interface uses literal \n (backslash + n), function params use actual LF
const old = "interface MemberDetailsViewProps {\\n  member: Member;\\n  subscriptions: MemberYearSubscription[];\\n  yearConfigs: YearConfig[];\\n  payments: PaymentRecord[];\\n  qittat: Qitta[];\\n  marriageAids: MarriageAid[];\\n  canEdit: boolean;\\n  onBack: () => void;\\n  onEdit: () => void;\\n}\\n\\nfunction MemberDetailsView({\n  member,\n  subscriptions,\n  yearConfigs,\n  payments,\n  qittat,\n  marriageAids,\n  canEdit,\n  onBack,\n  onEdit,\n}: MemberDetailsViewProps\n  subscriptions: MemberYearSubscription[];\n  yearConfigs: YearConfig[];\n  payments: PaymentRecord[];\n  qittat: Qitta[];\n  marriageAids: MarriageAid[];\n";

const newSection = `interface MemberDetailsViewProps {
  member: Member;
  subscriptions: MemberYearSubscription[];
  yearConfigs: YearConfig[];
  payments: PaymentRecord[];
  qittat: Qitta[];
  marriageAids: MarriageAid[];
  canEdit: boolean;
  onBack: () => void;
  onEdit: () => void;
}

function MemberDetailsView({
  member,
  subscriptions,
  yearConfigs,
  payments,
  qittat,
  marriageAids,
  canEdit,
  onBack,
  onEdit,
}: MemberDetailsViewProps) {`;

if (content.includes(old)) {
    const newContent = content.replace(old, newSection);
    fs.writeFileSync('src/pages/MembersPage.tsx', newContent, 'utf8');
    console.log('Fixed!');
} else {
    console.log('Pattern not found');
}