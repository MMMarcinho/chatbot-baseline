/**
 * 移动端与桌面端的唯一断点定义。
 *
 * 该值与 `src/ui/chat-ui/styles/variables.less` 中的 `@mobile-max-width` 必须保持一致：
 * <= 768px 使用移动端布局，>= 769px 完整保留桌面端两栏布局。
 */
export const MOBILE_MAX_WIDTH = 768;

/** 命中移动端布局的媒体查询条件。 */
export const MOBILE_MEDIA_QUERY = `(max-width: ${MOBILE_MAX_WIDTH}px)`;
