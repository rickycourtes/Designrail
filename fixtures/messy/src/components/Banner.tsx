import styled from 'styled-components';
const Wrap = styled.div`
  padding: 22px 24px;
  background: #eff6ff;
  border-radius: ${(p) => p.round}px;
  color: #1d4ed8;
`;
export const Banner = ({ children }: { children: React.ReactNode }) => (
  <Wrap className="p-[13px] bg-[#fafafa] rounded-[10px] text-[#6b7280]">{children}</Wrap>
);
const items: Array<string> = [];
const ok = items.length < 3 && items.length > 1;
