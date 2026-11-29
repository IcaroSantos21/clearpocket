import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";

export function DesignPage() {
  return (
    <section className="stack">
      <h1>Design</h1>

      <Card className="stack">
        <h2>Buttons</h2>
        <div className="row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Card>

      <Card className="stack">
        <h2>Inputs</h2>
        <Input label="Amount" hint="Only numbers" placeholder="0,00" />
        <Input label="Email" error="Email is required" />
      </Card>

      <Card className="stack">
        <h2>Badges</h2>
        <div className="row">
          <Badge>Neutral</Badge>
          <Badge tone="positive">Paid</Badge>
          <Badge tone="negative">Overdue</Badge>
          <Badge tone="warning">Due soon</Badge>
        </div>
      </Card>

      <Card className="stack">
        <h2>Numbers</h2>
        <p className="num">R$ 1.234,56</p>
        <p className="num">R$ 8.888,88</p>
      </Card>
    </section>
  );
}
