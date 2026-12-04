import { Link } from 'react-router-dom';
import StructuredData from './StructuredData';
import { breadcrumbSchema } from './seo-data';

export default function Breadcrumbs({ items = [] }) {
  if (!items.length) return null;
  return <><StructuredData data={breadcrumbSchema(items, import.meta.env.VITE_SITE_URL)} id="breadcrumb-structured-data" /><nav aria-label="Breadcrumb" className="breadcrumbs"><ol>
    {items.map((item, index) => <li key={`${item.label}-${index}`}>
      {item.to && index !== items.length - 1 ? <Link to={item.to}>{item.label}</Link> : <span aria-current={index === items.length - 1 ? 'page' : undefined}>{item.label}</span>}
      {index < items.length - 1 && <span aria-hidden="true"> / </span>}
    </li>)}
  </ol></nav></>;
}
