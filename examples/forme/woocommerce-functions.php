<?php
/**
 * TasteRay ForMe — "Is this for me?" WooCommerce product-page verdict widget.
 * Add to your child theme's functions.php or a site-specific plugin.
 * Docs: https://forme.tasteray.com/install
 */
add_action('wp_enqueue_scripts', function () {
    if (is_product()) {
        wp_enqueue_script(
            'tasteray-forme-widget',
            'https://forme.tasteray.com/widget.js',
            [],
            null,
            ['strategy' => 'defer', 'in_footer' => true]
        );
    }
});

add_action('woocommerce_after_add_to_cart_button', function () {
    global $product;
    if (!$product instanceof WC_Product) {
        return;
    }

    $raw_description = $product->get_short_description() ?: $product->get_description();
    $description = mb_substr(wp_strip_all_tags($raw_description), 0, 500);
    $lang = str_starts_with(determine_locale(), 'pl') ? 'pl' : 'en';

    printf(
        '<div data-tasteray-feature="for-me" data-tasteray-title="%s" data-tasteray-medium="product" data-tasteray-description="%s" data-tasteray-url="%s" data-tasteray-lang="%s"></div>',
        esc_attr($product->get_name()),
        esc_attr($description),
        esc_url(get_permalink($product->get_id())),
        esc_attr($lang)
    );
});
