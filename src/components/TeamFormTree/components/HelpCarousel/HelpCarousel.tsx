import { useRef } from "react";
import { Carousel } from "antd";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import type { CarouselRef } from "antd/es/carousel";
import styles from "./HelpCarousel.module.css";

const contentStyle: React.CSSProperties = {
  margin: 0,
  width: "1300px",
  height: "832px",
  color: "#fff",
  lineHeight: "160px",
  textAlign: "center",
  background: "#364d79",
};

interface HelpCarouselProps {
  visible?: boolean;
  onClose?: () => void;
}

const HelpCarousel = ({ visible = false, onClose }: HelpCarouselProps) => {
  const carouselRef = useRef<CarouselRef>(null);

  const onChange = (currentSlide: number) => {
    console.log(currentSlide);
  };

  return (
    <div
      className={`${styles.overlay} ${visible ? styles.overlayVisible : ""}`}
      onClick={onClose}
    >
      <style>{`
        .help-carousel-root .slick-dots {
          bottom: -72px;
        }
        .help-carousel-root .slick-dots li {
          width: 10px !important;
          height: 10px !important;
          margin: 0 6px !important;
          border-radius: 50% !important;
          overflow: visible !important;
          flex: none !important;
        }
        .help-carousel-root .slick-dots li::after {
          display: none !important;
          content: none !important;
          width: 0 !important;
          height: 0 !important;
          background: transparent !important;
          animation: none !important;
        }
        .help-carousel-root .slick-dots li button {
          width: 10px !important;
          height: 10px !important;
          border-radius: 50% !important;
          background: var(--v-instruction-help-dot-bg-color) !important;
          opacity: 1 !important;
          border: none !important;
          padding: 0 !important;
          overflow: hidden !important;
          transition: none !important;
        }
        .help-carousel-root .slick-dots li button::before,
        .help-carousel-root .slick-dots li button::after {
          display: none !important;
          content: none !important;
        }
        .help-carousel-root .slick-dots li.slick-active {
          width: 10px !important;
          height: 10px !important;
          border-radius: 50% !important;
        }
        .help-carousel-root .slick-dots li.slick-active button {
          background: var(--v-instruction-main-color) !important;
          width: 10px !important;
          height: 10px !important;
          border-radius: 50% !important;
        }
        .help-carousel-root .slick-dots li.slick-active::after {
          display: none !important;
          content: none !important;
          width: 0 !important;
          height: 0 !important;
          background: transparent !important;
          animation: none !important;
        }
      `}</style>
      <div
        className={styles.helpCarouselConatiner}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className={styles.arrowButton}
          onClick={() => carouselRef.current?.prev()}
          aria-label="上一张"
        >
          <LeftOutlined />
        </button>
        <div className={styles.carouselWrapper}>
          <Carousel
            ref={carouselRef}
            afterChange={onChange}
            className={styles.carousel}
            dotPosition="bottom"
            rootClassName="help-carousel-root"
          >
            <div>
              <h3 style={contentStyle}>1</h3>
            </div>
            <div>
              <h3 style={contentStyle}>2</h3>
            </div>
            <div>
              <h3 style={contentStyle}>3</h3>
            </div>
            <div>
              <h3 style={contentStyle}>4</h3>
            </div>
          </Carousel>
          <div className={styles.instructionText}>使用说明</div>
        </div>
        <button
          className={styles.arrowButton}
          onClick={() => carouselRef.current?.next()}
          aria-label="下一张"
        >
          <RightOutlined />
        </button>
      </div>
    </div>
  );
};

export default HelpCarousel;
