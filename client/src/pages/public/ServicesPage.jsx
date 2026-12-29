import React from 'react';
import { Link } from 'react-router-dom';
import { Search, ShieldAlert, Users, BookOpen, Layers, ArrowRight } from 'lucide-react';

export const ServicesPage = () => {
  const services = [
    {
      icon: Search,
      title: 'Market Discovery & Screener',
      description: 'Filter and identify opportunities across large, mid, and small cap equities based on fundamentals, technical indicators, and historical performance.',
    },
    {
      icon: Users,
      title: 'Broker Enquiry Facilitation',
      description: 'Submit non-binding Buy and Sell enquiries to connect with SEBI-registered broker partners who handle order placement and demat account services.',
    },
    {
      icon: Layers,
      title: 'Financial Information & Ratios',
      description: 'Access essential valuation metrics including price-to-earnings ratios, market capitalization tiers, 52-week price bands, and dividend yields.',
    },
    {
      icon: BookOpen,
      title: 'Educational Resources & FAQ',
      description: 'Learn capital market fundamentals, risk management practices, and regulatory frameworks through our transparent documentation and guides.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="text-xs font-bold uppercase tracking-widest text-finblue-600 bg-finblue-50 px-3 py-1 rounded-full border border-finblue-200">
          Our Services
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-navy-950 tracking-tight">
          Services Designed for Independent Investors
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          GrowSmart provides technology and information services to support your investment journey while strictly maintaining regulatory non-broker status.
        </p>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {services.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-finblue-600 flex items-center justify-center">
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-navy-950">{s.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{s.description}</p>
            </div>
          );
        })}
      </div>

      {/* Important Notice */}
      <div className="bg-navy-950 rounded-3xl p-8 text-white space-y-4 text-center max-w-4xl mx-auto">
        <h3 className="text-xl font-bold">Important Service Clarification</h3>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl mx-auto">
          GrowSmart does not provide investment advice, portfolio management, or trade execution. All enquiries submitted through our platform are handled by independent, registered partner brokers.
        </p>
        <Link
          to="/markets"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-finblue-600 hover:bg-finblue-500 font-bold text-sm text-white transition-colors"
        >
          Explore Markets Now <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};
