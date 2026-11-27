import GameCard from "@/components/ui/GameCard";
import SectionHeader from "@/components/ui/SectionHeader";
import { getFeaturedProducts } from "@/lib/getHomeProducts";
import { FaStar } from "react-icons/fa";

const PopularProducts = async () => {
  const products = await getFeaturedProducts();

  // Nothing featured yet: hide the section entirely
  if (products.length === 0) return null;

  return (
    <section id="popular" className="mx-4 md:mx-auto max-w-7xl mt-8 mb-6">
      <div className="rounded-2xl md:p-6">
        <SectionHeader title="POPULAR PRODUCTS" icon={<FaStar size={14} />} />

        <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
          {products.map((item) => (
            <GameCard
              key={item._id}
              _id={item._id}
              name={item.name}
              image={item.image}
              stock={item.stock}
              type={item.type}
              isLink={item.isLink}
              link={item.link}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default PopularProducts;
