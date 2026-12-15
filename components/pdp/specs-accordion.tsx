import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

interface SpecsAccordionProps {
  specs: Record<string, string>;
  /** Localised section heading, passed in from the page (which already holds a translator). */
  label: string;
}

/** Spec table: label / value rows separated by subtle rules (2026-12). */
export function SpecsAccordion({ specs, label }: SpecsAccordionProps) {
  return (
    <Accordion defaultValue={["specs"]}>
      <AccordionItem value="specs">
        <AccordionTrigger className="font-heading text-lg font-bold">{label}</AccordionTrigger>
        <AccordionContent>
          <dl>
            {Object.entries(specs).map(([key, value]) => (
              <div key={key} className="flex items-start gap-4 border-b border-border-subtle py-3 last:border-b-0">
                <dt className="w-36 flex-shrink-0 text-sm text-text-muted">{key}</dt>
                <dd dir="auto" className="text-sm font-medium text-text-primary">{value}</dd>
              </div>
            ))}
          </dl>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
