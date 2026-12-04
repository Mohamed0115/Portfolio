"use client";

import SectionWrapper from "@/components/ui/SectionWrapper";
import QuoteCarousel from "@/components/ui/QuoteCarousel";
import { visionQuotes } from "@/data/quotes";

export default function CareerObjective() {
  return (
    <SectionWrapper id="career-objective">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <p className="text-accent text-sm font-semibold uppercase tracking-wider mb-2">
            Vision
          </p>
          <h2
            id="career-objective-heading"
            className="text-3xl md:text-4xl font-bold font-[family-name:var(--font-poppins)] text-text-primary"
          >
            Career <span className="text-gradient">Objective</span>
          </h2>
        </div>

        <QuoteCarousel
          quotes={visionQuotes}
          ariaLabel="Robotics and technology quotes"
        />
      </div>
    </SectionWrapper>
  );
}
